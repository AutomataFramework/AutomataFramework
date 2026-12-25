import { expect, mock, test } from 'bun:test'
import { hostSameBrowser } from '@automataframework/rooms/same-browser'
import type { ServerMessage } from '@automataframework/rooms/protocol'

test('neither importing the adapter nor running the demo loads the SDK', async () => {
  let loads = 0
  mock.module('@colyseus/sdk', () => {
    loads++
    return {}
  })
  const { openRoomPort } = await import('../../../src/online/port.ts')
  expect(loads).toBe(0)
  const channel = crypto.randomUUID()
  const stop = hostSameBrowser(channel)
  const reply = Promise.withResolvers<ServerMessage>()
  const events: string[] = []
  const port = openRoomPort(
    { sameBrowser: true, channel },
    {
      receive: reply.resolve,
      closed: () => events.push('closed'),
    },
    (word) => events.push(word),
  )
  try {
    port.send({ type: 'make', least: 2, most: 3 })
    expect(await reply.promise).toMatchObject({ type: 'room', place: 0 })
    expect(loads).toBe(0)
  } finally {
    port.close()
    port.close()
    port.send({ type: 'leave' })
    stop()
  }
  expect(events).toEqual([])
})

test('a missing demo host wakes, times out and releases the port', async () => {
  const events: string[] = []
  const lost = Promise.withResolvers<void>()
  const { openRoomPort } = await import('../../../src/online/port.ts')
  const port = openRoomPort(
    { sameBrowser: true, channel: crypto.randomUUID() },
    {
      receive: () => {},
      closed: lost.resolve,
    },
    (word) => events.push(word),
    { wakingMs: 1, timeoutMs: 20 },
  )
  port.send({ type: 'make', least: 2, most: 2 })
  await lost.promise
  expect(events).toEqual(['onlineWaking', 'onlineNoServer'])
})

test('an open protocol 2 connection with a silent old server reports the update message', async () => {
  const { openRoomPort } = await import('../../../src/online/port.ts')
  const reply = Promise.withResolvers<ServerMessage>()
  const port = openRoomPort(
    { sameBrowser: true, channel: crypto.randomUUID() },
    { receive: reply.resolve, closed: () => reply.reject(Error('Unexpected close')) },
    () => {},
    { wakingMs: 1, versionMs: 20 },
  )
  port.send({ type: 'join', protocol: 2, code: 'ABCD' })
  expect(await reply.promise).toEqual({ type: 'refused', why: 'onlineWrongVersion' })
  port.close()
})
