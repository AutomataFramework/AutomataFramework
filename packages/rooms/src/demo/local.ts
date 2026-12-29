import type { createRooms } from '../room/rooms.ts'
import { createRoomPort, type RoomListener, type RoomPort } from '../transport/protocol.ts'
export type Clock = Parameters<typeof createRooms>[0]
export type Host = ReturnType<typeof createRooms>

/** A single page can deliver directly, in the order of its injected clock. */
export function localPort(listener: RoomListener, host: Host): RoomPort {
  let connection: ReturnType<Host['connect']>
  const { port, receive, failed } = createRoomPort(
    listener,
    (message) => connection?.receive(message),
    () => connection?.disconnect(),
  )
  connection = host.connect({ send: receive, close: failed })
  return port
}
