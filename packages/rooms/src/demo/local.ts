import type { createRooms } from '../logic.ts'
import { type RoomListener, type RoomPort, serverMessage } from '../protocol.ts'
export type Clock = Parameters<typeof createRooms>[0]
export type Host = ReturnType<typeof createRooms>

/** A single page can deliver directly, in the order of its injected clock. */
export function localPort(listener: RoomListener, host: Host): RoomPort {
  let closed = false
  const connection = host.connect({
    send(message) {
      if (!closed) listener.receive(serverMessage.parse(message))
    },
    close() {
      if (closed) return
      closed = true
      listener.closed()
    },
  })
  return {
    send(message) {
      if (!closed) connection?.receive(message)
    },
    close() {
      if (closed) return
      closed = true
      connection?.disconnect()
    },
  }
}
