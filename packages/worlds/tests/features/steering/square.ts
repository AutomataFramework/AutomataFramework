import {
  createSimulationHost,
  distance3D,
  hashState,
  newState,
  restoreState,
  secondsFromTicks,
  serialize,
  step,
  type Game,
} from '@automataframework/core'
import { steer, walkerFor, type NavigationRoutes } from '@automataframework/worlds'

function point(x: number, z: number) {
  return { x, y: 0, z }
}

const floor: NavigationRoutes = {
  polygons: [[point(-12, -12), point(-12, 12), point(12, 12), point(12, -12)]],
  edges: [[]],
  unattached: [],
}
const blockers = { version: 0, closed: {} }

function initial() {
  return Array.from({ length: 32 }, (_, index) => {
    const lane = ((index % 8) - 3.5) * 1.6
    const side = index % 16 < 8 ? 8 : -8
    const position3D = index < 16 ? point(side, lane) : point(lane, side)
    const goal = index < 16 ? point(-side, lane) : point(lane, -side)
    const actor = {
      id: String(index),
      radius: 0.3,
      position3D,
      goal,
      velocity3D: point(0, 0),
      facing3D: point(0, 1),
    }
    const status = walkerFor(actor, floor, blockers, 2).moveTo(goal)
    if (status !== 'complete') throw Error(status)
    return actor
  })
}

type Square = ReturnType<typeof initial>

const game: Game<Square> = {
  init: initial,
  update(state) {
    const actors = state.game
    const walkers = actors.map((actor) => walkerFor(actor, floor, blockers, 2))
    const wishes = actors.map(({ id, radius, velocity3D }, index) => walkers[index]!.wish(id, radius, velocity3D))
    const velocities = steer(wishes, [], secondsFromTicks(1))
    for (const [index, actor] of actors.entries()) {
      actor.velocity3D = velocities[index]!
      walkers[index]!.tick(() => {}, actor.velocity3D)
      for (let earlier = 0; earlier < index; earlier++) {
        const other = actors[earlier]!
        const distance = distance3D(actor.position3D, other.position3D)
        if (!(distance >= actor.radius + other.radius - 0.01))
          throw Error(`Tick ${state.tick}: ${actor.id} and ${other.id} only ${distance} metres apart`)
      }
    }
    return state
  },
}

export function crossSquare(reload: boolean) {
  const host = createSimulationHost()
  try {
    let state = newState(game, { players: 1, seed: 7 }, host)
    const hashes = []
    while (state.tick < 1200) {
      state = step(game, state, [{ down: [], sticks: {} }])
      if (reload && state.tick === 240) {
        const loaded = restoreState<Square>(JSON.parse(JSON.stringify(serialize(state))), host)
        if (!loaded.ok) throw Error(loaded.missing)
        state = loaded.state
      }
      hashes.push(hashState(state))
    }
    const arrived = state.game.filter((actor) => distance3D(actor.position3D, actor.goal) < 0.01).length
    return { hashes, arrived }
  } finally {
    host.destroy()
  }
}
