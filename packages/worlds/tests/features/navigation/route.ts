import {
  createSimulationHost,
  hashState,
  newState,
  restoreState,
  serialize,
  step,
  type Game,
} from '@automataframework/core'
import { readNavigation3D, walkerFor, type LinkType, type PathFlags } from '@automataframework/worlds'

type Position = [number, number, number]
const platforms: Position[] = [
  [0, 0, 0],
  [4, 0, 0],
  [8, 2, 0],
  [8, 6, 0],
  [12, 6, 0],
  [8, 4, 5],
]
const vertices = platforms.flatMap(([x, y, z]) => [x - 1, y, z - 1, x - 1, y, z + 1, x + 1, y, z + 1, x + 1, y, z - 1])
const polys = platforms.map((_, index) => ({ vertices: [0, 1, 2, 3].map((corner) => 4 * index + corner) }))
export const mesh = { format: 1, mesh: { tiles: { 0: { vertices, polys } } } }
function link(type: LinkType, from: number, to: number, cost: number) {
  return { type, from3D: platforms[from]!, to3D: platforms[to]!, cost }
}
export const routes = readNavigation3D(mesh, [
  link('jump', 0, 1, 2),
  link('climb', 1, 2, 3),
  link('ladder', 2, 3, 4),
  link('portal', 3, 4, 1),
  link('climb', 2, 5, 6),
  link('jump', 5, 3, 6),
])
export const goal = { x: 13, y: 6, z: 0 }
const blockers = { version: 0, closed: {} }
function initial() {
  return {
    actor: { position3D: { x: 0, y: 0, z: 0 }, facing3D: { x: 0, y: 0, z: 1 } },
    events: [] as string[],
    moving: true,
  }
}
type Journey = ReturnType<typeof initial>
export function travel(flags: PathFlags, reload: boolean) {
  const game: Game<Journey> = {
    init() {
      const data = initial()
      const status = walkerFor(data.actor, routes, blockers, 30).moveTo(goal, flags)
      if (status !== 'complete') throw Error(status)
      return data
    },
    update(state) {
      const data = state.game
      const walker = walkerFor(data.actor, routes, blockers, 30)
      data.moving = walker.tick(({ name, type }) => data.events.push([state.tick, name, type].join(' ')))
      return state
    },
  }
  const host = createSimulationHost()
  try {
    let state = newState(game, { players: 1, seed: 7 }, host)
    const hashes: string[] = []
    const positions = []
    while (state.game.moving && state.tick < 60) {
      state = step(game, state, [{ down: [], sticks: {} }])
      if (reload && state.tick === 12) {
        const loaded = restoreState<Journey>(JSON.parse(JSON.stringify(serialize(state))), host)
        if (!loaded.ok) throw Error(loaded.missing)
        state = loaded.state
      }
      hashes.push(hashState(state))
      positions.push(state.game.actor.position3D)
    }
    return { hashes, positions, events: state.game.events }
  } finally {
    host.destroy()
  }
}
