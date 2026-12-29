import { createRoomPort } from '../src/transport/protocol.ts'
import { expect, test } from 'bun:test'
import { clientMessage, limits, serverMessage } from '../src/protocol.ts'
import { input, inputs, saved, setup } from './fixtures.ts'

const invalid = [
  null,
  {},
  { type: 'ready', place: 0 },
  { type: 'make', least: 3, most: 2 },
  { type: 'make', least: 2, most: 5 },
  { type: 'join', code: '1010' },
  { type: 'inputs', list: [], from: 4, at: 2 },
  { ...inputs(4), place: 1 },
  { ...inputs(4), list: [{ ...input, away: true }] },
  { ...inputs(4), list: [{ ...input, down: Array(17).fill('jump') }] },
  { ...inputs(4), list: [{ ...input, down: ['Jump!'] }] },
  ...[2, -2, NaN, Infinity, -Infinity].map((axis) => ({
    type: 'inputs',
    from: 4,
    at: 2,
    list: [{ down: [], sticks: { move: [0, axis] } }],
  })),
  { ...inputs(4), at: NaN },
  { ...inputs(4), from: 2.5 },
  { type: 'memento', memento: { ...saved(2), state: { tick: 2, text: 'a'.repeat(300 * 1024) } } },
  { type: 'memento', memento: { ...saved(2), state: { tick: 2, text: 'é'.repeat(140 * 1024) } } },
]
test('malformed messages are dropped before they reach the other place', () => {
  const { start, first, second } = setup()
  start()
  const before = second.messages.length
  for (const bad of invalid) {
    expect(clientMessage.safeParse(bad).success).toBe(false)
    first.send(bad)
  }
  expect(second.messages).toHaveLength(before)
  expect(serverMessage.safeParse({ type: 'gone', place: 4, tick: 1 }).success).toBe(false)
  expect(
    serverMessage.safeParse({ type: 'resync', memento: saved(1), inputs: [{ ...inputs(3), place: -1 }] }).success,
  ).toBe(false)
})
test('both ends of the batch and the sender clock stay in bounds', () => {
  const { start, first, second } = setup()
  start()
  first.send(inputs(3))
  const before = second.messages.length
  for (const message of [
    inputs(2),
    inputs(604),
    { ...inputs(603), list: [input, input] },
    { ...inputs(4), at: 604 },
    { ...inputs(4), at: 0 },
  ])
    first.send(message)
  expect(second.messages).toHaveLength(before)
  first.send(inputs(603))
  expect(second.last('inputs').from).toBe(603)
})
test('message 121 is dropped and a third consecutive second over closes the line', () => {
  const { make, first, second, advance } = setup()
  make()
  function burst() {
    advance(1000)
    const before = second.messages.length
    for (let index = 0; index < 120; index++) first.send({ type: 'ready' })
    expect(second.messages.length - before).toBe(120)
    first.send({ type: 'ready' })
  }
  burst()
  expect(second.last('room').places[0]?.ready).toBe(false)
  burst()
  expect(first.closed).toBe(false)
  burst()
  expect(first.closed).toBe(true)
})
test('after five misses every join is refused for the rest of the minute', () => {
  const { make, browser, advance } = setup()
  const code = make(2, 4)
  const guest = browser()
  for (let index = 0; index < 5; index++) guest.send({ type: 'join', code: 'ZZZZ' })
  expect(guest.last('refused').why).toBe('onlineNoRoom')
  guest.send({ type: 'join', code: 'ZZZZ' })
  expect(guest.messages[5]).toEqual({ type: 'refused', why: 'onlineTooManyTries' })
  advance(59_999)
  guest.send({ type: 'join', code })
  expect(guest.messages[6]).toEqual({ type: 'refused', why: 'onlineTooManyTries' })
  advance(1)
  guest.send({ type: 'join', code })
  expect(guest.last('room').place).toBe(2)
})
test('the connection cap applies across all rooms and recovers on close', () => {
  const { browser, first } = setup()
  for (let index = 2; index < limits.connections; index++) expect(browser().closed).toBe(false)
  expect(browser().closed).toBe(true)
  first.drop()
  expect(browser().closed).toBe(false)
})

test('B6: only valid player commands reach the other seat', () => {
  const { start, first, second } = setup()
  start()
  const before = second.messages.length
  const send = (commands: unknown[]) => first.send({ ...inputs(2), list: [{ ...input, commands }] })
  const buy = { name: 'shop.buy', params: { item: 'apple', count: 1 } }
  send(Array.from({ length: 5 }, () => buy))
  send([{ name: 'x'.repeat(49) }])
  send([{ ...buy, params: { item: ['apple'] } }])
  expect(second.messages.length).toBe(before)
  send([buy])
  expect(second.messages.at(-1)).toMatchObject({ type: 'inputs', list: [{ ...input, commands: [buy] }] })
})

test('invalid server data closes the port once and silences both directions', () => {
  const calls: string[] = []
  const { port, receive, failed } = createRoomPort(
    { receive: (message) => calls.push(message.type), closed: () => calls.push('closed') },
    (message) => calls.push(message.type),
    () => calls.push('close'),
  )
  port.send({ type: 'ready' })
  receive({ type: 'capture' })
  receive({ type: 'gone', place: 4, tick: 1 })
  receive({ type: 'capture' })
  port.send({ type: 'ready' })
  failed()
  port.close()
  expect(calls).toEqual(['ready', 'capture', 'close', 'closed'])
})
