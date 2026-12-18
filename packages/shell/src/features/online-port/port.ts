import { type ClientMessage, type RoomListener, type RoomPort, serverMessage } from './protocol.ts'
import type { onlineSchema } from '../formats/formats.ts'
import type { z } from 'zod'

type Address = Pick<z.infer<typeof onlineSchema>, 'server' | 'sameBrowser' | 'channel'>
type Notice = (word: 'onlineWaking' | 'onlineNoServer') => void

async function connect(server: string, listener: RoomListener): Promise<RoomPort> {
  const { Client } = await import('@colyseus/sdk')
  const room = await new Client(server).joinOrCreate('rooms')
  room.reconnection.enabled = false
  const stop = room.onMessage('message', (value: unknown) => {
    const parsed = serverMessage.safeParse(value)
    if (parsed.success) listener.receive(parsed.data)
    else listener.closed()
  })
  room.onLeave(listener.closed)
  room.onError(listener.closed)
  return {
    send: (message) => room.send('message', message),
    close() {
      stop()
      room.onLeave.remove(listener.closed)
      room.onError.remove(listener.closed)
      void room.leave().catch(() => {})
    },
  }
}

/** The first reply, including a refusal, proves the relay is awake. A host tab may be absent too. */
export function openRoomPort(
  address: Address,
  listener: RoomListener,
  notice: Notice,
  { wakingMs = 2000, timeoutMs = 10_000 } = {},
): RoomPort {
  let port: RoomPort | undefined
  let closed = false
  let waiting = true
  const queue: ClientMessage[] = []
  const waking = setTimeout(() => notice('onlineWaking'), wakingMs)
  const timeout = setTimeout(failed, timeoutMs)
  function clear() {
    clearTimeout(waking)
    clearTimeout(timeout)
  }
  function close() {
    if (closed) return
    closed = true
    clear()
    queue.length = 0
    port?.close()
  }
  function failed() {
    if (closed) return
    close()
    if (waiting) notice('onlineNoServer')
    listener.closed()
  }
  const target: RoomListener = {
    receive(message) {
      if (closed) return
      if (waiting) clear()
      waiting = false
      listener.receive(message)
    },
    closed: failed,
  }
  async function start() {
    if (address.sameBrowser) {
      const { sameBrowser } = await import('@automataframework/rooms/same-browser')
      port = sameBrowser(target, address.channel)
    } else if (address.server) port = await connect(address.server, target)
    else throw new Error('Missing room server')
    if (closed) return port.close()
    for (const message of queue) port.send(message)
    queue.length = 0
  }
  void start().catch(failed)
  return {
    send(message) {
      if (closed) return
      if (port) port.send(message)
      else queue.push(message)
    },
    close,
  }
}
