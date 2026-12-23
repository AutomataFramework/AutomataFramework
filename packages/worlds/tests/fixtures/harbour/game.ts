import { createSimulationHost, type Game } from '@automataframework/core'
import { openScene3D, resolveScene3D, type SceneState3D } from '@automataframework/3d/scene'
import { createBlockers, type Blockers } from '@automataframework/extensions/paths'
import {
  startPhysics3D,
  loadPhysics3D,
  addSceneBodies3D,
  addBody3D,
  setBodyVelocity3D,
} from '@automataframework/physics'
import { compileEnvironment3D, createPathMap3D } from '../../../src/index.ts'
import { setPortal3D } from '../../../src/play.ts'
import { harbour } from './harbour.ts'
export const start = { players: 1, seed: 17 }
export const built = compileEnvironment3D(harbour)
export const paths = createPathMap3D(built.paths, built.positions3D)
export const quay = { x: 0, y: 0.6, z: 0 }
export const yard = { ...quay, x: 14 }
export type HarbourState = { scene: SceneState3D; blockers: Blockers }
export async function inHarbour(
  check: (game: Game<HarbourState>, own: import('@automataframework/core').SimulationHost) => void,
  file = harbour,
) {
  const engine = await loadPhysics3D()
  const own = createSimulationHost()
  const compiled = compileEnvironment3D(file)
  try {
    check(
      {
        init(_start, _world, simulation) {
          startPhysics3D(simulation, engine, { layers: ['sectors'] })
          const scene = openScene3D(compiled.scene)
          addSceneBodies3D(simulation, resolveScene3D(compiled.scene, scene))
          addBody3D(
            simulation,
            'ball',
            { type: 'dynamic', shapes: [{ shape: 'sphere', radius: 0.15 }] },
            { x: 7, y: 0.6, z: -0.31 },
          )
          setBodyVelocity3D(simulation, 'ball', { x: 0, y: 0, z: 3 })
          return { scene, blockers: createBlockers(compiled.paths) }
        },
        update(state, inputs, simulation) {
          if (inputs[0]?.down.includes('open')) setPortal3D(simulation, state.game.blockers, 'gate', false)
          return state
        },
      },
      own,
    )
  } finally {
    own.destroy()
  }
}
