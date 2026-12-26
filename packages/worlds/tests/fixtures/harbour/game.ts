import { createSimulationHost, isDown, type GameDefinition, type SimulationHost } from '@automataframework/core'
import { openScene, resolveScene, type SceneState3D } from '@automataframework/3d/scene'
import { createBlockers, type Blockers } from '@automataframework/extensions/paths'
import {
  physicsModule3D,
  loadPhysics3D,
  addSceneBodies3D,
  addBody3D,
  setBodyVelocity3D,
} from '@automataframework/physics'
import { compileEnvironment, createPathMap3D } from '../../../src/index.ts'
import { setPortal } from '../../../src/play.ts'
import { harbour } from './harbour.ts'
export const start = { players: 1, seed: 17 }
export const built = compileEnvironment(harbour)
export const paths = createPathMap3D(built.paths, built.positions3D)
export const quay = { x: 0, y: 0.6, z: 0 }
export const yard = { ...quay, x: 14 }
export type HarbourState = { scene: SceneState3D; blockers: Blockers }
export async function inHarbour(
  check: (game: GameDefinition<HarbourState>, own: SimulationHost) => void,
  file = harbour,
) {
  const engine = await loadPhysics3D()
  const own = createSimulationHost()
  const compiled = compileEnvironment(file)
  try {
    const game: GameDefinition<HarbourState> = {
      modules: [physicsModule3D(engine, () => ({ layers: ['sectors'] }))],
      start(_options, simulation) {
        const scene = openScene(compiled.scene)
        addSceneBodies3D(simulation, resolveScene(compiled.scene, scene))
        addBody3D(
          simulation,
          'ball',
          { type: 'rigidbody', shapes: [{ shape: 'sphere', radius: 0.15 }] },
          { x: 7, y: 0.6, z: -0.31 },
        )
        setBodyVelocity3D(simulation, 'ball', { x: 0, y: 0, z: 3 })
        return { scene, blockers: createBlockers(compiled.paths) }
      },
      update({ blockers }, simulation) {
        if (isDown(simulation, 'open')) setPortal(simulation, blockers, 'gate', false)
      },
    }
    check(game, own)
  } finally {
    own.destroy()
  }
}
