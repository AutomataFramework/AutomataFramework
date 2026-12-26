import { expect, expectTypeOf, test } from 'bun:test'
import type { PlayerInput } from '@automataframework/core'
import { startRoomServer } from '@automataframework/rooms'
import * as relay from '@automataframework/rooms/protocol'
import * as client from '../../../src/online/protocol.ts'
import { openRoomPort } from '../../../src/online/port.ts'

test('every player input fits on the wire and back', () => {
  expectTypeOf<relay.PlayerInput>().toEqualTypeOf<PlayerInput>()
})

test('the shell and relay agree on both directions of the room protocol', () => {
  expectTypeOf<client.RoomPort>().toEqualTypeOf<relay.RoomPort>()
  expectTypeOf<client.RoomListener>().toEqualTypeOf<relay.RoomListener>()
  expectTypeOf<client.ClientMessage>().toEqualTypeOf<relay.ClientMessage>()
  expectTypeOf<client.ServerMessage>().toEqualTypeOf<relay.ServerMessage>()

  const inputs = { type: 'inputs', from: 1, at: 0, list: [{ down: ['jump'], sticks: {} }] } as const
  const memento = {
    tick: 1,
    state: { tick: 1, score: 2 },
    now: [],
    frozenPresses: [['jump']],
    frozenCommands: [{ player: 0, command: { name: 'buy', params: { quantity: 2 } } }],
    presses: [],
  }
  const room = { type: 'room', code: 'ABCD', token: 'held', place: 3, count: 3, places: [] } as const
  const outbound = [
    { type: 'hold', tick: 1, reason: 'load' },
    { type: 'ready-at-tick', tick: 1 },
    { type: 'make', least: 1, most: 2, protocol: 3 },
    { type: 'join', code: 'ABCD', protocol: 3 },
    { type: 'make', least: 1, most: 4 },
    { type: 'join', code: 'ABCD', token: 'held' },
    { type: 'ready' },
    inputs,
    { type: 'hash', tick: 1, hash: 'abc' },
    { type: 'memento', memento },
    { type: 'leave' },
    { type: 'make', least: 3, most: 2 },
    { ...inputs, list: [] },
    { type: 'join', code: '1010' },
  ]
  const inbound = [
    { type: 'hold', tick: 1, reason: 'load', place: 0 },
    { type: 'resume', tick: 1 },
    { type: 'refused', why: 'onlineWrongVersion' },
    room,
    { type: 'refused', why: 'onlineCouldNotReturn' },
    { type: 'start', seed: 0, here: [0, 3], most: 4 },
    { ...inputs, place: 0 },
    { type: 'idle', place: 1, from: 1, to: 3 },
    { type: 'gone', place: 0, tick: 1 },
    { type: 'back', place: 0, tick: 2 },
    { type: 'split', tick: 1 },
    { type: 'capture' },
    { type: 'resync', memento, inputs: [{ ...inputs, place: 3 }] },
    { type: 'ended', why: 'onlineTooFew' },
    { ...room, place: 4 },
    { ...room, count: 4 },
    { ...room, token: '' },
    { ...room, extra: true },
    { type: 'resync', memento, inputs: [{ ...inputs, place: -1 }] },
    { type: 'resync', memento: { ...memento, state: { tick: 1, text: 'é'.repeat(140_000) } }, inputs: [] },
  ]
  for (const [local, remote, examples] of [
    [client.clientMessage, relay.clientMessage, outbound],
    [client.serverMessage, relay.serverMessage, inbound],
  ] as const) {
    for (const value of examples) {
      const expected = remote.safeParse(value)
      const actual = local.safeParse(value)
      expect(actual.success).toBe(expected.success)
      if (expected.success) expect(actual.data).toStrictEqual(expected.data)
    }
  }
})

test('a real local room answers queued messages and a server close ends the line once', async () => {
  const server = await startRoomServer({ port: 0 })
  const reply = Promise.withResolvers<client.ServerMessage>()
  const lost = Promise.withResolvers<void>()
  const events: string[] = []
  const port = openRoomPort(
    { server: 'http://127.0.0.1:' + server.port },
    {
      receive: reply.resolve,
      closed() {
        events.push('closed')
        lost.resolve()
      },
    },
    (word) => events.push(word),
  )
  try {
    port.send({ type: 'make', least: 2, most: 2 })
    expect(await reply.promise).toMatchObject({ type: 'room', place: 0 })
  } finally {
    await server.close()
  }
  await lost.promise
  port.close()
  port.close()
  port.send({ type: 'ready' })
  expect(events).toEqual(['closed'])
})

test('B6: relay and shell accept at most four bounded flat commands in both directions', () => {
  const allowed = { name: 'a'.repeat(48), params: { item: 'x'.repeat(64), count: 1, here: true } }
  for (const wire of [relay, client]) {
    const check = (commands: unknown[], expected: boolean) => {
      const message = { type: 'inputs', from: 2, at: 0, list: [{ down: [], sticks: {}, commands }] }
      expect(wire.clientMessage.safeParse(message).success).toBe(expected)
      expect(wire.serverMessage.safeParse({ ...message, place: 1 }).success).toBe(expected)
    }
    check(
      Array.from({ length: 4 }, () => allowed),
      true,
    )
    check(
      Array.from({ length: 5 }, () => allowed),
      false,
    )
    for (const command of [
      { name: '' },
      { name: 'x'.repeat(49) },
      { name: 'use', params: { id: {} } },
      { name: 'use', params: { id: 'x'.repeat(65) } },
      { name: 'pin', params: Object.fromEntries(Array.from({ length: 9 }, (_, index) => [index, index])) },
    ])
      check([command], false)
  }
})
