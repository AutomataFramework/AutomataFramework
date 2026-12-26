import type { IncomingMessage } from 'node:http'
import type { RemoteGuard } from '@automataframework/core'

type Socket = {
  send(value: string | Buffer): void
  on(event: 'message', receive: (value: Buffer, binary: boolean) => void): void
  once(event: 'close', end: () => void): void
  close(): void
}
type Side = 'game' | 'tool'
export function relay() {
  const peers = new Map<Side, Socket>()
  return (socket: Socket, request: IncomingMessage, guard: RemoteGuard) => {
    const side = new URL(request.url ?? '/', 'http://localhost').searchParams.get('automataRemote')
    if (side !== 'game' && side !== 'tool') return
    if (!guard('read') || peers.has(side)) return socket.close()
    peers.set(side, socket)
    const other = side === 'game' ? 'tool' : 'game'
    socket.once('close', () => {
      peers.delete(side)
      peers.get(other)?.close()
    })
    socket.on('message', (value, binary) => {
      if (!guard('read')) return socket.close()
      const target = peers.get(other)
      if (binary) {
        if (side === 'game') target?.send(value)
        return
      }
      if (value.length > 4194304) return socket.close()
      const text = value.toString()
      let message
      try {
        message = JSON.parse(text)
      } catch {
        return socket.close()
      }
      if (message?.jsonrpc !== '2.0') return
      if (side === 'tool') {
        if (typeof message.method !== 'string' || message.buffers) return socket.close()
        const write = message.method === 'content.submit' || message.method === 'content.undo'
        if (!target || !guard(write ? 'write' : 'read')) {
          socket.send(
            JSON.stringify({
              jsonrpc: '2.0',
              id: message.id,
              error: { code: -32001, message: target ? 'Remote access refused.' : 'No game connected.' },
            }),
          )
          return
        }
      }
      target?.send(text)
    })
  }
}
