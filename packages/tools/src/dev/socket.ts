import type { RemotePort, RemoteGuard } from '@automataframework/core'

export function connectGame(url: URL, guard: RemoteGuard, serve: (port: RemotePort) => () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let socket: WebSocket
  let stop: (() => void) | undefined
  function open() {
    stop = serve(socketPort(socket, guard))
  }
  function reconnect() {
    stop = undefined
    timer = setTimeout(connect, 500)
  }
  function connect() {
    socket = new WebSocket(url, 'vite-hmr')
    socket.addEventListener('open', open)
    socket.addEventListener('close', reconnect)
  }
  connect()
  return () => {
    clearTimeout(timer)
    socket.removeEventListener('open', open)
    socket.removeEventListener('close', reconnect)
    if (stop) stop()
    else socket.close()
  }
}

/**
 * A Vite connection dedicated to the tool. A text header precedes each group of binary frames.
 * @param socket - WebSocket carrying inspection messages.
 * @param guard - Optional connection guard.
 */
export function socketPort(socket: WebSocket, guard?: RemoteGuard): RemotePort {
  socket.binaryType = 'arraybuffer'
  const messages = new Set<Parameters<RemotePort['onMessage']>[0]>()
  const closes = new Set<() => void>()
  let closed = false
  let message = ''
  let remaining = 0
  let bytes: ArrayBuffer[] = []
  function close() {
    if (closed) return
    closed = true
    socket.close()
    messages.clear()
    for (const listener of closes) listener()
    closes.clear()
  }
  socket.addEventListener('close', close)
  socket.addEventListener('message', ({ data }) => {
    if (closed) return
    if (typeof data === 'string') {
      if (new TextEncoder().encode(data).length > 4194304) return close()
      let header
      try {
        header = JSON.parse(data)
      } catch {
        return close()
      }
      if (header?.jsonrpc !== '2.0') return
      if (remaining) return close()
      remaining = header.buffers ?? 0
      if (!Number.isSafeInteger(remaining) || remaining < 0) return close()
      message = data
      bytes = []
    } else {
      if (!remaining || !(data instanceof ArrayBuffer)) return close()
      remaining--
      bytes.push(data)
    }
    if (!remaining) for (const listener of messages) listener(message, bytes)
  })
  return {
    ...(guard && { guard }),
    close,
    onMessage(listener) {
      if (!closed) messages.add(listener)
      return () => messages.delete(listener)
    },
    onClose(listener) {
      if (closed) listener()
      else closes.add(listener)
      return () => closes.delete(listener)
    },
    send(text, frames = []) {
      if (closed) return
      const header = frames.length ? JSON.stringify({ ...JSON.parse(text), buffers: frames.length }) : text
      if (new TextEncoder().encode(header).length > 4194304) throw RangeError('Remote messages must fit in 4 MB.')
      socket.send(header)
      for (const frame of frames) socket.send(frame)
    },
  }
}
