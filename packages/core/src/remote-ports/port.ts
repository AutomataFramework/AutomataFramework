/** Decides whether to allow a remote read or write. */
export type RemoteGuard = (action: 'read' | 'write') => boolean
type Receive = (message: string, bytes: readonly ArrayBuffer[]) => void
/** Carries messages between inspector and game. */
export type RemotePort = {
  send(message: string, bytes?: readonly ArrayBuffer[]): void
  onMessage(listener: Receive): () => void
  onClose(listener: () => void): () => void
  close(): void
  /** Supplied by the receiving transport, never by a request. Unauthenticated ports fail closed. */
  guard?: RemoteGuard
}
/** Identifies a remote session and its trusted origin. */
export type RemoteSession = { origin: string; token: string; guard?: RemoteGuard }

export function checkSize(message: string) {
  const limit = 4 * 1024 * 1024
  if (message.length > limit || new TextEncoder().encode(message).length > limit)
    throw RangeError('Remote messages must fit in 4 MB. Send files as bytes.')
}

function allowed(session: RemoteSession, peer: RemoteSession): RemoteGuard {
  return (action) => {
    if (!session.token || session.token !== peer.token || session.origin !== peer.origin) return false
    if (!URL.canParse(session.origin)) return false
    const url = new URL(session.origin)
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== session.origin) return false
    return session.guard?.(action) ?? ['localhost', '127.0.0.1'].includes(url.hostname)
  }
}

function endpoint(send: RemotePort['send'], disconnect: () => void, guard: RemoteGuard) {
  const messages = new Set<Receive>()
  const closes = new Set<() => void>()
  let closed = false
  function end() {
    if (closed) return
    closed = true
    messages.clear()
    for (const listener of closes) listener()
    closes.clear()
  }
  const port: RemotePort = {
    guard,
    send(message, bytes = []) {
      if (closed) return
      checkSize(message)
      send(message, bytes)
    },
    onMessage(listener) {
      if (!closed) messages.add(listener)
      return () => messages.delete(listener)
    },
    onClose(listener) {
      if (closed) listener()
      else closes.add(listener)
      return () => closes.delete(listener)
    },
    close() {
      if (closed) return
      end()
      disconnect()
    },
  }
  return {
    port,
    end,
    receive(message: string, bytes: readonly ArrayBuffer[]) {
      for (const listener of messages) listener(message, bytes)
    },
  }
}

/**
 * Client first, game second. The game owns the credentials it expects.
 * @param session - Client session settings.
 * @param peer - Settings for the other endpoint.
 */
export function memoryPorts(session: RemoteSession, peer = session): readonly [RemotePort, RemotePort] {
  const client = endpoint(
    (text, bytes = []) => game.receive(text, structuredClone(bytes)),
    () => game.end(),
    allowed(peer, session),
  )
  const game = endpoint(
    (text, bytes = []) => client.receive(text, structuredClone(bytes)),
    () => client.end(),
    allowed(session, peer),
  )
  return [client.port, game.port]
}

/**
 * Creates a window message transport for remote inspection.
 * @param target - Window receiving messages.
 * @param options - Session origin and token.
 */
export function messagePort(target: Window, options: RemoteSession): RemotePort {
  const { origin, token } = options
  if (!token || origin === '*' || origin === 'null' || new URL(origin).origin !== origin)
    throw Error('Give a fixed origin and a session token.')
  function post(message: string | null, bytes: readonly ArrayBuffer[] = []) {
    target.postMessage({ automata: token, message, bytes }, origin, [...bytes])
  }
  const channel = endpoint(post, () => post(null), allowed(options, options))
  function receive(event: MessageEvent) {
    if (event.source !== target || event.origin !== origin || event.data?.automata !== token) return
    const { message, bytes } = event.data
    if (message === null) return channel.end()
    if (typeof message === 'string' && Array.isArray(bytes) && bytes.every((value) => value instanceof ArrayBuffer))
      channel.receive(message, bytes)
  }
  globalThis.addEventListener('message', receive)
  channel.port.onClose(() => globalThis.removeEventListener('message', receive))
  return channel.port
}
