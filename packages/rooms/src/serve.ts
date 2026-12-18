import { startRoomServer } from './index.ts'

const server = await startRoomServer({ port: 2567 })
console.log('Rooms listening on http://127.0.0.1:2567')
process.once('SIGINT', () => server.close())
process.once('SIGTERM', () => server.close())
