import {
  type Playable,
  createSimulationHost,
  type Inputs,
  type PlayerInput,
  seededRandom,
  secondsFromTicks,
} from '@automataframework/core'
import { createOnlinePlay } from '../online/play.ts'
import type { ClientMessage, RoomPort } from '../online/protocol.ts'

type Options<GameState> = {
  players: 2
  delayTicks: number
  lossShare: number
  seed: number
  game?: Playable<GameState>
}

/** The relay is ordered and reliable. Each lost packet holds the queue until its next transmission. */
function network(delay: number, loss: number, random: () => number) {
  const packets: { due: number; deliver(): void }[] = []
  let tick = 0
  let dropped = 0
  function wrap(port: RoomPort): RoomPort {
    return {
      close: port.close,
      send(message: ClientMessage) {
        if (message.type !== 'inputs') return port.send(message)
        const delayTicks = Math.floor(random() * (delay + 1))
        packets.push({ due: tick + delayTicks, deliver: () => port.send(message) })
      },
    }
  }
  function advance() {
    tick++
    while (packets.length && packets[0]!.due <= tick) {
      if (random() < loss) {
        dropped++
        break
      }
      packets.shift()!.deliver()
    }
  }
  return {
    wrap,
    advance,
    get tick() {
      return tick
    },
    get dropped() {
      return dropped
    },
    get waiting() {
      return packets.length > 0
    },
    clear() {
      packets.length = 0
    },
  }
}

/** Two local players on the same relay and rollback path as an online game. */
export async function previewRoom<GameState = object>({
  players,
  delayTicks,
  lossShare,
  seed,
  game,
}: Options<GameState>) {
  if (
    players !== 2 ||
    !Number.isSafeInteger(seed) ||
    !Number.isSafeInteger(delayTicks) ||
    delayTicks < 0 ||
    !(lossShare >= 0 && lossShare <= 1)
  )
    throw RangeError('Use two players, a whole seed and delay, and a loss share from zero to one.')
  const { hostSameBrowser, sameBrowser } = await import('@automataframework/rooms/same-browser')
  const random = seededRandom(seed)
  const link = network(delayTicks, lossShare, random)
  let countdown = 0
  const now = () => countdown + secondsFromTicks(link.tick) * 1000
  const host = hostSameBrowser({ now, dice: () => Math.floor(random() * 2 ** 32) })
  const source: Playable<GameState> = game ?? { start: () => ({}) }
  const worlds = createSimulationHost('room preview')
  function client() {
    const context = createSimulationHost('preview player')
    worlds.children.add(context)
    return createOnlinePlay(source, {
      context,
      least: players,
      most: players,
      now,
      event() {},
      open: (listener) => link.wrap(sameBrowser(listener, host)),
    })
  }
  const clients = [client(), client()] as const
  const pending: PlayerInput[][] = [[], []]
  let closed = false
  function close() {
    if (closed) return
    closed = true
    link.clear()
    pending.length = 0
    try {
      try {
        clients[0].leave()
      } finally {
        clients[1].leave()
      }
    } finally {
      worlds.destroy()
    }
  }
  try {
    clients[0].make()
    clients[1].join(clients[0].code)
    for (const player of clients) player.ready()
    countdown = clients[0].lobby!.count * 1000
    host.update()
  } catch (error) {
    close()
    throw error
  }
  function waiting() {
    return link.waiting || pending.some((queue) => queue.length)
  }
  function deliver() {
    for (const [place, player] of clients.entries()) {
      const queue = pending[place]!
      if (queue.length && !player.state?.outcome) player.step(() => queue.shift()!)
      if (player.state?.outcome) queue.length = 0
    }
    link.advance()
    host.update()
    for (const player of clients) player.reconcile()
  }
  return {
    clients,
    close,
    [Symbol.dispose]: close,
    get dropped() {
      return link.dropped
    },
    step(inputs: Inputs = []) {
      if (closed) return
      for (const [place, queue] of pending.entries())
        queue.push(structuredClone(inputs[place] ?? { down: [], sticks: {} }))
      deliver()
    },
    flush() {
      if (closed) return
      for (let left = delayTicks + 1000; waiting() && left > 0; left--) deliver()
      if (waiting()) throw Error('The preview could not deliver all inputs.')
    },
  }
}
