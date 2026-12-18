import { expect, mock, test } from 'bun:test'
import { openRoomPort } from '../../../src/features/online-port/port.ts'

function signal() {
  const handlers = new Set<() => void>()
  return Object.assign((handler: () => void) => handlers.add(handler), {
    remove: (handler: () => void) => handlers.delete(handler),
    handlers,
  })
}

test('malformed replies tear down the SDK listeners once and closed ports ignore later sends', async () => {
  const sent = Promise.withResolvers<void>()
  const onLeave = signal()
  const onError = signal()
  const traffic: unknown[] = []
  let reply: ((raw: unknown) => void) | undefined
  const room = {
    onLeave,
    onError,
    reconnection: { enabled: true },
    onMessage(channel: string, receive: (raw: unknown) => void) {
      expect(channel).toBe('message')
      reply = receive
      return () => {
        reply = undefined
      }
    },
    send(channel: string, message: unknown) {
      traffic.push([channel, message])
      sent.resolve()
    },
    leave() {
      traffic.push('leave')
      return Promise.reject(new Error('Already disconnected'))
    },
  }
  mock.module('@colyseus/sdk', () => ({
    Client: class {
      joinOrCreate(name: string) {
        expect(name).toBe('rooms')
        return Promise.resolve(room)
      }
    },
  }))
  const port = openRoomPort(
    { server: 'ws://localhost' },
    {
      receive: (message) => traffic.push(message),
      closed: () => traffic.push('closed'),
    },
    (word) => traffic.push(word),
  )
  const request = { type: 'join', code: 'ABCD' } as const
  port.send(request)
  await sent.promise
  expect(room.reconnection.enabled).toBe(false)
  expect(onLeave.handlers.size).toBe(1)
  expect(onError.handlers.size).toBe(1)
  reply!({ type: 'room', places: 'invalid' })
  port.close()
  port.close()
  port.send(request)
  expect(reply).toBeUndefined()
  expect(onLeave.handlers.size).toBe(0)
  expect(onError.handlers.size).toBe(0)
  expect(traffic).toEqual([['message', request], 'leave', 'onlineNoServer', 'closed'])
})
