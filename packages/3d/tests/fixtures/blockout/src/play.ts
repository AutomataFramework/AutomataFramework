// The blockout's rules: everything `update` does, with no drawing, so it runs in Node for tests and replays.
import {
  type Cutscene,
  type Game,
  type Level,
  type State,
  areaAt,
  content,
  moveFromCamera,
  playCutscene,
  stick,
  updateCamera,
} from '@automataframework/core'
import { addBox, startPhysics } from '@automataframework/physics'

export type Blockout = {
  player: [number, number, number]
  /** Ticks the game has run, standing still while a cutscene plays. */
  timer: number
  /** The crate that drops as the gate opens, once it has. */
  crate: number | null
  gateOpen: boolean
  /** The cutscenes already played, so each plays once. */
  seen: string[]
}

const speed = 0.12

/** Every box and ramp of the level as a piece the camera can ask about. */
function build(level: Level): void {
  for (const box of level.boxes) addBox({ at: box.at, size: box.size, fixed: true, id: box.id })
  for (const ramp of level.ramps) addBox({ at: ramp.at, size: ramp.size, fixed: true, id: ramp.id, rise: ramp.rise })
}

export const rules: Game<Blockout> = {
  init() {
    const level = content<Level>('level')
    startPhysics()
    build(level)
    return { player: [...level.start], timer: 0, crate: null, gateOpen: false, seen: [] }
  },
  update(state: State<Blockout>) {
    const level = content<Level>('level')
    const game = state.game
    state.objective ??= level.objective
    game.timer += 1
    const camera = updateCamera(state as State<unknown>, level, game.player)
    const [dx, dz] = moveFromCamera(stick('move'), camera.yaw)
    game.player[0] += dx * speed
    game.player[2] += dz * speed
    const area = areaAt(level, game.player)
    if (!area) {
      // The edge of the level: step back in.
      game.player[0] -= dx * speed
      game.player[2] -= dz * speed
    }
    for (const spot of level.cutscenes) {
      const [x, z] = [game.player[0], game.player[2]]
      const inside = x >= spot.from[0] && x <= spot.to[0] && z >= spot.from[1] && z <= spot.to[1]
      if (!inside || game.seen.includes(spot.id)) continue
      game.seen.push(spot.id)
      // A crate drops as the gate opens: it is mid-air for the whole cutscene, so a skip that let time run would show.
      game.crate = addBox({ at: [x + 2, 5, 2], size: [1, 1, 1], velocity: [0, -1, 0] })
      playCutscene(state as State<unknown>, content<Cutscene>(spot.id))
    }
    return state
  },
}
