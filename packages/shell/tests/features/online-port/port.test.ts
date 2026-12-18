import { expect, expectTypeOf, test } from 'bun:test'
import type { PlayerInput } from '@automataframework/core'
import { startRoomServer } from '@automataframework/rooms'
import type { PlayerInput as WireInput, ServerMessage } from '@automataframework/rooms/protocol'
import { openRoomPort } from '../../../src/features/online-port/port.ts'

test('every player input fits on the wire and back', () => {
  expectTypeOf<WireInput>().toEqualTypeOf<PlayerInput>()
})

test('a real local room answers queued messages and a server close ends the line once', async () => {
  const server = await startRoomServer({ port: 0 })
  const reply = Promise.withResolvers<ServerMessage>()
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
