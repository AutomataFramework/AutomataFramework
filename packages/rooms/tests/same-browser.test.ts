import { test, expect } from 'bun:test'
import { hostSameBrowser, sameBrowser } from '../src/same-browser.ts'
import { limits, type ServerMessage } from '../src/protocol.ts'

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
  stop()
})

test('closing twice and sending after close are harmless', async () => {
  const name = crypto.randomUUID()
  const peer = new BroadcastChannel(name)
  const port = sameBrowser({ receive: () => {}, closed: () => {} }, name)
  const messages: unknown[] = []
  const done = Promise.withResolvers<void>()
  const marker = new BroadcastChannel(name)
  peer.addEventListener('message', ({ data }) => {
    if (data === 'done') done.resolve()
    else messages.push(data)
  })
  try {
    port.close()
    port.close()
    port.send({ type: 'ready' })
    const post = marker.postMessage.bind(marker)
    post('done')
    await done.promise
    expect(messages).toEqual([{ from: expect.any(String), closed: true }])
  } finally {
    peer.close()
    marker.close()
  }
})

test('the host refuses an excess connection once and accepts it after another closes', async () => {
  const name = crypto.randomUUID()
  const stop = hostSameBrowser(name)
  const channel = new BroadcastChannel(name)
  const post = channel.postMessage.bind(channel)
  const joined = Promise.withResolvers<void>()
  const replies: unknown[] = []
  channel.addEventListener('message', ({ data }) => {
    replies.push(data)
    if (data.message?.type === 'room') joined.resolve()
  })
  try {
    for (let index = 0; index < limits.connections; index++) post({ from: String(index), message: { type: 'ready' } })
    const request = { from: 'extra', message: { type: 'make', least: 1, most: 2 } }
    post(request)
    post({ from: 'extra', closed: true })
    post({ from: '0', closed: true })
    post(request)
    await joined.promise
    expect(replies).toEqual([
      { to: 'extra', closed: true },
      { to: '0', closed: true },
      { to: 'extra', message: expect.objectContaining({ type: 'room' }) },
    ])
  } finally {
    channel.close()
    stop()
  }
})
