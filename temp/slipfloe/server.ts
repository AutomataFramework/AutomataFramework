// The room server the game looks for in public/config/online.json. It listens on this computer only.
import { startRoomServer } from '@automataframework/rooms'

const server = await startRoomServer({ port: 2677 })
console.log(`Rooms listening on http://127.0.0.1:${server.port}`)
process.once('SIGINT', () => void server.close())
process.once('SIGTERM', () => void server.close())
