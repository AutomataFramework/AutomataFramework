import { openTransport, type Transports } from './transport.ts'

// Direct package consumers. A Vite game gets only its chosen transport from the game plugin.
const transports: Transports = {
  async connect(server) {
    const { Client } = await import('@colyseus/sdk')
    return new Client(server).joinOrCreate('rooms')
  },
  demo: () => import('@automataframework/rooms/same-browser'),
}
export const openRoomPort = openTransport.bind(null, transports)
