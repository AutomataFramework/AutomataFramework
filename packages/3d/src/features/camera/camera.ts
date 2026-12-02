import {
  type Camera,
  type Level,
  type SceneQuery,
  type State,
  context,
  cos,
  cutsceneView,
  sin,
} from '@automataframework/core'
import { live, setShot } from '../renderer/renderer.ts'
import { createArm } from './arm.ts'
import { createCutaway } from './cutaway.ts'
import { createRig } from './rig.ts'

type Point = readonly [number, number, number]
type Own = {
  level: Level
  rig: ReturnType<typeof createRig>
  arm: ReturnType<typeof createArm>
  cutaway: ReturnType<typeof createCutaway>
  feet: Point
  report: CameraStats
}
/** What `__automata.stats().camera` says: the mode, the area, the spring arm's tier and what the orbit cut away. */
export type CameraStats = {
  mode: Camera['mode'] | 'cutscene'
  area: string
  tier: string
  cut: string[]
  stepped: number
}

// Each running game has its own rig, kept in its context.
const key = Symbol('3d camera')
const head = 1.5
// How far right of the player's head the over-the-shoulder camera looks.
const shoulder = 0.6

function rigFor(level: Level, query: SceneQuery | undefined): Own {
  const parts = context().parts
  const had = parts.get(key) as Own | undefined
  if (had?.level === level) return had
  const arm = createArm(query)
  const cutaway = createCutaway(query, level)
  const own: Own = {
    level,
    arm,
    cutaway,
    feet: [0, 0, 0],
    rig: createRig(level.areas, {
      shoulder: (wanted, pivot) => arm.pull(wanted, pivot),
      orbit: (wanted, pivot) => cutaway.pull(wanted, pivot, own.feet),
    }),
    report: { mode: 'shoulder', area: '', tier: 'far', cut: [], stepped: 0 },
  }
  const [width, height] = [live().width, live().height]
  own.rig.setSize(width, height)
  parts.set(key, own)
  return own
}

/**
 * Points this frame's view, from `draw`: it reads the state's camera (the turn `updateCamera` keeps) and the player
 * at `target`, and works out the shot with the level's camera for that area. `query` is the level to ask about walls
 * (`sceneQuery()` from the physics package); with none the spring arm stays far and nothing cuts away.
 */
export function camera3d(
  state: State<unknown>,
  options: { level: Level; target: Point; query?: SceneQuery },
): CameraStats {
  const own = rigFor(options.level, options.query)
  const first = options.level.areas[0]
  const camera: Camera = state.camera ?? {
    mode: first?.mode ?? 'shoulder',
    yaw: 0,
    pitch: 0.3,
    zoom: 1,
    area: first?.id ?? '',
  }
  const [x, y, z] = options.target
  own.feet = options.target
  const top: Point = [x, y + head, z]
  const side: Point = [top[0] - sin(camera.yaw) * shoulder, top[1], top[2] + cos(camera.yaw) * shoulder]
  const pivot = camera.mode === 'shoulder' ? side : top
  const scene = cutsceneView(state)?.shot ?? null
  const shot = own.rig.frame(camera, { pivot, look: pivot, feet: options.target }, scene, 1 / 60)
  setShot(shot)
  const l = live()
  const orbiting = camera.mode === 'orbit' && !scene
  l.cut = new Set(orbiting ? own.cutaway.cut() : [])
  const near = camera.mode === 'shoulder' && !scene && own.arm.tier() === 'near'
  l.seeThrough = near ? 0.55 : 0
  own.report = {
    mode: scene ? 'cutscene' : camera.mode,
    area: camera.area,
    tier: camera.mode === 'shoulder' ? own.arm.tier() : '',
    cut: [...l.cut],
    stepped: orbiting ? own.cutaway.stepped() : 0,
  }
  return own.report
}

/** The last frame's camera, for `__automata.stats().camera`; null before the game has drawn one. */
export const cameraStats = (): CameraStats | null => (context().parts.get(key) as Own | undefined)?.report ?? null
