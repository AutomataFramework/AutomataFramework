import { test, expect } from 'bun:test'
import { hostSameBrowser, sameBrowser } from '../src/same-browser.ts'
import type { ServerMessage } from '../src/protocol.ts'

test('two ports meet through BroadcastChannel without a server', async () => {
  const name = crypto.randomUUID()
  const stop = hostSameBrowser(name)
  function open() {
    const reply = Promise.withResolvers<ServerMessage>()
    const closed = Promise.withResolvers<void>()
    const port = sameBrowser({ receive: reply.resolve, closed: closed.resolve }, name)
    return { port, message: reply.promise, closed: closed.promise }
  }
  const first = open()
  const second = open()
  try {
    first.port.send({ type: 'make', least: 2, most: 4 })
    const room = await first.message
    if (room.type !== 'room') throw new Error('Missing room')
    second.port.send({ type: 'join', code: room.code })
    expect(await second.message).toMatchObject({ type: 'room', code: room.code, place: 1 })
  } finally {
    stop()
  }
  await Promise.all([first.closed, second.closed])
})
