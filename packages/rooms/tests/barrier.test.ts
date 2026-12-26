import { expect, test } from 'bun:test'
import { inputs, setup } from './fixtures.ts'
import { limits } from '../src/protocol.ts'

const hold = { type: 'hold', tick: 3, reason: 'load' } as const
const ready = { type: 'ready-at-tick', tick: 3 }
const wrong = { type: 'refused', why: 'onlineWrongVersion' } as const
function match() {
  const room = setup()
  const { first, second, advance } = room
  first.send({ type: 'make', protocol: 3, least: 2, most: 2 })
  second.send({ type: 'join', protocol: 3, code: first.last('room').code })
  first.send({ type: 'ready' })
  second.send({ type: 'ready' })
  advance(3000)
  first.send(inputs(2))
  return room
}

test('old clients can play together but cannot mix versions or open a load barrier', () => {
  const { first, second, browser, start } = setup()
  first.send({ type: 'make', least: 1, most: 2, protocol: 99 })
  expect(first.last('refused')).toEqual(wrong)
  first.send({ type: 'make', least: 1, most: 2, protocol: 2 })
  expect(first.last('refused')).toEqual(wrong)
  const code = start()
  const extra = browser()
  extra.send({ type: 'join', code, protocol: 3 })
  expect(extra.last('refused')).toEqual(wrong)
  first.send(hold)
  expect(second.messages.some((message) => message.type === 'hold')).toBe(false)
  const modern = setup()
  modern.first.send({ type: 'make', protocol: 3, least: 1, most: 2 })
  modern.second.send({ type: 'join', code: modern.first.last('room').code })
  expect(modern.second.messages).toEqual([wrong])
})

test('a slow disk keeps its seat until every player is ready at the confirmed tick', () => {
  const { first, second, advance } = match()
  first.send(hold)
  expect(second.messages.some((message) => message.type === 'hold')).toBe(false)
  second.send(inputs(2))
  first.send(hold)
  expect(second.last('hold')).toEqual({ ...hold, place: 0 })
  first.send(ready)
  second.send({ ...ready, tick: 4 })
  advance(limits.holdMs - 1)
  expect(first.closed || second.closed).toBe(false)
  expect(first.messages.some((message) => message.type === 'resume')).toBe(false)
  second.send(ready)
  first.send(hold)
  for (const peer of [first, second]) {
    expect(peer.messages.filter((message) => message.type === 'hold')).toHaveLength(1)
    expect(peer.last('resume')).toEqual({ type: 'resume', tick: 3 })
  }
  advance(limits.quietMs - 1)
  expect(first.closed || second.closed).toBe(false)
})

test('a lost line still uses the reconnect grace period while a slow reader gets one minute', () => {
  for (const drop of [false, true]) {
    const { first, second, advance } = match()
    second.send(inputs(2))
    first.send(hold)
    first.send(ready)
    advance(5000)
    if (drop) second.drop()
    advance((drop ? limits.quietMs : limits.holdMs - 5000) - 1)
    expect(first.messages.some((message) => message.type === 'resume')).toBe(false)
    advance(1)
    expect(first.last('gone').place).toBe(1)
    expect(first.last('resume').tick).toBe(3)
    expect(first.closed).toBe(false)
  }
})
