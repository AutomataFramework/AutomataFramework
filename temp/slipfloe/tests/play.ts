// Plays the real game with no browser: its own content files, its own rules, and inputs a careless player might make.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Game,
  type Inputs,
  type Play as Recording,
  createSimulationHost,
  engineFor,
  gameFromPlan,
  hashState,
  loadGame,
  newState,
  secondsFromTicks,
  seededRandom,
  simulationOf,
  step,
} from '@automataframework/core'
import { hostSameBrowser, sameBrowser } from '@automataframework/rooms/same-browser'
import { createOnlinePlay } from '../../../packages/shell/src/online/play.ts'
import { game as definition } from '../src/game.ts'
import type { Floe, Play } from '../src/state.ts'

export const still = { down: [], sticks: {} }

/**
 * The same wild presses for the same seed, with the numbers a real stick gives rather than round ones. Both lean
 * towards the other's side, so that they meet.
 */
export function wildInputs(seed: number, ticks: number): Inputs[] {
  let state = seed
  const roll = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2 ** 32
  }
  const players = [still, still].map(() => ({ x: 0, y: 0, slide: false, left: 0 }))
  return Array.from({ length: ticks }, () =>
    players.map((player, place) => {
      if (player.left-- <= 0)
        Object.assign(player, {
          x: (roll() * 1.4 - 0.4) * (place ? -1 : 1),
          y: roll() * 1.2 - 0.6,
          slide: roll() < 0.6,
          left: 8 + roll() * 40,
        })
      return { down: player.slide ? ['slide'] : [], sticks: { move: [player.x, player.y] as [number, number] } }
    }),
  )
}

const read = (path: string) => readFileSync(join(import.meta.dirname, '../public', path))

/** The game as a page runs it, on a host that has read its content. */
async function floe() {
  const { plan } = await engineFor(definition).build({
    content: null,
    read: async (path) => new Uint8Array(read(path)),
  })
  const host = createSimulationHost()
  host.plan = plan
  const loaded = await loadGame(async (path) => read(path).toString(), host, { kinds: Object.fromEntries(plan.kinds) })
  if (!loaded.ok) throw Error(JSON.stringify(loaded.problems))
  return { game: gameFromPlan(definition, plan) as Game<Floe>, host }
}

export async function sitDown(players: number, seed = 5) {
  const { game, host } = await floe()
  let state = newState(game, { players, seed }, host)
  return {
    get simulation() {
      return simulationOf(host) as Play
    },
    get hash() {
      return hashState(state)
    },
    run(ticks: number, inputs: Inputs | ((tick: number) => Inputs) = []) {
      for (let tick = 0; tick < ticks; tick += 1)
        state = step(game, state, typeof inputs === 'function' ? inputs(state.tick) : inputs)
    },
    leave: () => host.destroy(),
  }
}

/** Where a recording ends when it is played again here. */
export async function endOf({ players, seed, runs }: Recording) {
  const table = await sitDown(players, seed)
  for (const [ticks, inputs] of runs) table.run(ticks, inputs)
  const { hash } = table
  table.leave()
  return hash
}

/**
 * Two players in one room, whose presses arrive up to `late` ticks late and in order. `previewRoom` does this for a
 * game with no content files. Its hosts are its own, so a game that reads content cannot load any into them.
 */
export async function lateRoom(late: number, seed: number) {
  const random = seededRandom(seed)
  const packets: { due: number; deliver(): void }[] = []
  let tick = 0
  let countdown = 0
  const now = () => countdown + secondsFromTicks(tick) * 1000
  const relay = hostSameBrowser({ now, dice: () => Math.floor(random() * 2 ** 32) })
  const tables = [await floe(), await floe()]
  const clients = tables.map(({ game, host }) =>
    createOnlinePlay(game, {
      context: host,
      least: 2,
      most: 2,
      now,
      event() {},
      open(listener) {
        const port = sameBrowser(listener, relay)
        return {
          close: port.close,
          send(message) {
            if (message.type !== 'inputs') return port.send(message)
            packets.push({ due: tick + Math.floor(random() * (late + 1)), deliver: () => port.send(message) })
          },
        }
      },
    }),
  )
  const [one, other] = clients as [(typeof clients)[0], (typeof clients)[0]]
  one.make()
  other.join(one.code)
  for (const client of clients) client.ready()
  countdown = one.lobby!.count * 1000
  relay.update()
  return {
    one,
    other,
    step(inputs?: Inputs) {
      if (inputs) for (const [place, client] of clients.entries()) client.step(() => inputs[place]!)
      tick += 1
      while (packets.length && packets[0]!.due <= tick) packets.shift()!.deliver()
      relay.update()
      for (const client of clients) client.reconcile()
    },
    leave() {
      for (const client of clients) client.leave()
      for (const { host } of tables) host.destroy()
    },
  }
}
