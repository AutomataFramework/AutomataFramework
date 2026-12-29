import { randomInt } from 'node:crypto'
import { once } from 'node:events'
import { type Client, Room, Server, createEndpoint, createRouter } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { createRooms } from './logic.ts'
import { limits, type RoomPort } from './protocol.ts'
import { localPort } from './demo/local.ts'

type Options = { port: number; now?: () => number; delayMs?: number; host?: string }

/** One Colyseus connection can try several codes. The relay owns the places, even across sockets. */
export async function startRoomServer({ port, now = Date.now, delayMs = 0, host = '127.0.0.1' }: Options) {
  const rooms = createRooms({ now, dice: () => randomInt(2 ** 32) })
  const clients = new Map<Client, RoomPort>()
  class Gateway extends Room {
    onCreate() {
      this.onMessage('*', (client, type, message) => {
        clients.get(client)?.send(type === 'message' ? message : undefined)
      })
    }
    onJoin(client: Client) {
      const connection = localPort(
        {
          receive(message) {
            const deliver = () => {
              if (clients.has(client)) client.send('message', message)
            }
            if (delayMs) setTimeout(deliver, delayMs)
            else deliver()
          },
          closed: () => client.leave(),
        },
        rooms,
      )
      clients.set(client, connection)
    }
    onLeave(client: Client) {
      clients.get(client)?.close()
      clients.delete(client)
    }
  }
  const transport = new WebSocketTransport({
    maxPayload: limits.bytes * 2,
    beforeUpgrade: () => (clients.size >= limits.connections ? new Response(null, { status: 503 }) : undefined),
  })
  const server = new Server({ transport, greet: false, gracefullyShutdown: false })
  server.router = createRouter({ health: createEndpoint('/health', { method: 'GET' }, async () => new Response('ok')) })
  server.define('rooms', Gateway)
  const http = await server.serverless()
  http.listen(port, host)
  await once(http, 'listening')
  const address = http.address()
  if (!address || typeof address === 'string') throw new Error('Missing room server port')
  const timer = setInterval(rooms.update, 50)
  return {
    port: address.port,
    async close() {
      clearInterval(timer)
      const closed = once(http, 'close')
      await server.gracefullyShutdown(false)
      await closed
    },
  }
}
