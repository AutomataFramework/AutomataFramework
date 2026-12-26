import { createRooms } from '../src/logic.ts'
import { serverMessage, type ServerMessage } from '../src/protocol.ts'

export const input = { down: ['jump'], sticks: { move: [-1, 0.5] as [number, number] }, early: { jump: 3 } }
export const inputs = (from: number) => ({ type: 'inputs' as const, from, list: [input], at: from - 2 })
export const saved = (tick: number) => ({
  tick,
  state: { tick, game: { score: 42 } },
  now: [input],
  frozenPresses: [],
  frozenCommands: [],
  presses: [{}],
})

export function setup() {
  let time = 0
  let dice = 0
  const rooms = createRooms({ now: () => time, dice: () => dice++ })
  function advance(ms: number) {
    time += ms
    rooms.update()
  }
  function browser() {
    const messages: ServerMessage[] = []
    let closed = false
    const connection = rooms.connect({
      send: (message) => messages.push(serverMessage.parse(message)),
      close: () => {
        closed = true
      },
    })
    function last<Kind extends ServerMessage['type']>(type: Kind) {
      const message = messages.findLast((entry) => entry.type === type)
      if (!message) throw new Error('Missing ' + type)
      return message as Extract<ServerMessage, { type: Kind }>
    }
    return {
      messages,
      last,
      get closed() {
        return closed
      },
      send: (message: unknown) => connection?.receive(message),
      drop: () => connection?.disconnect(),
    }
  }
  const first = browser()
  const second = browser()
  function make(least = 2, most = 2) {
    first.send({ type: 'make', least, most })
    const { code } = first.last('room')
    second.send({ type: 'join', code })
    return code
  }
  function start(least = 2, most = 2) {
    const code = make(least, most)
    first.send({ type: 'ready' })
    second.send({ type: 'ready' })
    advance(3000)
    return code
  }
  return { advance, browser, first, second, make, start }
}
