import { type ClientMessage, type RoomListener, type RoomPort, serverMessage } from './protocol.ts'
import type { onlineSchema } from '../formats/screen-schemas.ts'
import type { z } from 'zod'

export type Address = Pick<z.infer<typeof onlineSchema>, 'server' | 'sameBrowser' | 'channel'>
type Notice = (word: 'onlineWaking' | 'onlineNoServer') => void

export type Transports = {
  connect?(server: string): Promise<import('@colyseus/sdk').Room>
  demo?(): Promise<typeof import('@automataframework/rooms/same-browser')>
}
async function connect(
  open: NonNullable<Transports['connect']>,
  server: string,
  listener: RoomListener,
): Promise<RoomPort> {
  const room = await open(server)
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
export function openTransport(
  loaders: Transports,
  address: Address,
  listener: RoomListener,
  notice: Notice,
  { wakingMs = 2000, timeoutMs = 10_000, versionMs = 5000 } = {},
): RoomPort {
  let port: RoomPort | undefined
  let closed = false
  let waiting = true
  const queue: ClientMessage[] = []
  const waking = setTimeout(() => notice('onlineWaking'), wakingMs)
  const timeout = setTimeout(failed, timeoutMs)
  let reply: ReturnType<typeof setTimeout> | undefined
  function transmit(message: ClientMessage) {
    if ((message.type === 'make' || message.type === 'join') && (message.protocol ?? 1) > 1) {
      clearTimeout(timeout)
      clearTimeout(reply)
      reply = setTimeout(() => {
        close()
        listener.receive({ type: 'refused', why: 'onlineWrongVersion' })
      }, versionMs)
    }
    port!.send(message)
  }
  function clear() {
    clearTimeout(reply)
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
      clear()
      waiting = false
      listener.receive(message)
    },
    closed: failed,
  }
  async function start() {
    if (address.sameBrowser && loaders.demo) {
      const { sameBrowser } = await loaders.demo()
      port = sameBrowser(target, address.channel)
    } else if (address.server && loaders.connect) port = await connect(loaders.connect, address.server, target)
    else throw new Error('Missing room server')
    if (closed) return port.close()
    for (const message of queue) transmit(message)
    queue.length = 0
  }
  void start().catch(failed)
  return {
    send(message) {
      if (closed) return
      if (port) transmit(message)
      else queue.push(message)
    },
    close,
  }
}
