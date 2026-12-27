import { localPort, type Clock, type Host } from './demo/local.ts'
import { createRooms } from './logic.ts'
import { type RoomListener, type RoomPort, serverMessage } from './protocol.ts'

const channelName = 'automata-rooms'
/**
 * Run once in the demo's host tab. Each player, including the host, opens a separate port.
 * @param name - Browser channel name.
 * @param clock - Clock for the room host.
 */
export function hostSameBrowser(name?: string): () => void
export function hostSameBrowser(clock: Clock): Host
export function hostSameBrowser(name: string | Clock = channelName) {
  if (typeof name !== 'string') return createRooms(name)
  const channel = new BroadcastChannel(name)
  const post = channel.postMessage.bind(channel)
  const rooms = createRooms({ now: Date.now, dice: () => crypto.getRandomValues(new Uint32Array(1))[0]! })
  const clients = new Map<string, NonNullable<ReturnType<typeof rooms.connect>>>()
  function disconnect(id: string) {
    const client = clients.get(id)
    if (!client) return
    clients.delete(id)
    client.disconnect()
    post({ to: id, closed: true })
  }
  let stopped = false
  channel.addEventListener('message', ({ data }) => {
    if (stopped) return
    const id = data?.from
    if (typeof id !== 'string') return
    if (data.closed) return disconnect(id)
    let client = clients.get(id)
    if (!client) {
      client = rooms.connect({
        send: (message) => post({ to: id, message }),
        close: () => disconnect(id),
      })
      if (!client) return post({ to: id, closed: true })
      clients.set(id, client)
    }
    client.receive(data.message)
  })
  const timer = setInterval(rooms.update, 50)
  return () => {
    if (stopped) return
    stopped = true
    clearInterval(timer)
    for (const id of clients.keys()) disconnect(id)
    channel.close()
  }
}

/**
 * Connects a room listener to a local host or browser channel.
 * @param listener - Receives messages and closure notifications.
 * @param name - Channel name or local host.
 */
export function sameBrowser(listener: RoomListener, name: string | Host = channelName): RoomPort {
  if (typeof name !== 'string') return localPort(listener, name)
  const channel = new BroadcastChannel(name)
  const post = channel.postMessage.bind(channel)
  const from = crypto.randomUUID()
  let closed = false
  function close() {
    if (closed) return
    closed = true
    post({ from, closed: true })
    channel.close()
  }
  channel.addEventListener('message', ({ data }) => {
    if (closed || data?.to !== from) return
    const parsed = serverMessage.safeParse(data.message)
    if (parsed.success) listener.receive(parsed.data)
    else {
      close()
      listener.closed()
    }
  })
  return {
    send(message) {
      if (!closed) post({ from, message })
    },
    close,
  }
}
