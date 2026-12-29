import {
  createFeel,
  type FeelEntry,
  createRuleMemory,
  defineGame,
  isDown,
  type Simulation,
} from '@automataframework/core'
import { resolveScene, sceneKind3D, type ResolvedScene } from '@automataframework/3d/scene'
import { createLife } from '@automataframework/extensions/life'
import { createLevels } from '@automataframework/extensions/levels'
import { goalsSchema } from '@automataframework/extensions/goals'
import {
  addFloatingCapsule3D,
  addSceneBodies3D,
  loadPhysics3D,
  moveFloatingCapsule3D,
  physicsComponents3D,
  physicsModule3D,
  placeBody3D,
  setBodyVelocity3D,
  worldQuery3D,
  updateFloatingCapsule,
} from '@automataframework/physics'
import { worldComponents, fairGrow } from '../../../src/index.ts'
import { appearAt, createLandingFeel, createWorldPlay, updateLandingFeel, updateWorldPlay } from '../../../src/play.ts'
import { room } from './room.ts'

const engine = await loadPhysics3D()
export const start = { players: 1, seed: 17 }
export const goals = goalsSchema.parse({
  format: 1,
  id: 'tasks',
  kind: 'goals',
  goals: [
    { id: 'reach', words: 'Reach' },
    { id: 'escape', words: 'Escape', needs: ['reach'], final: true },
  ],
})
function begin(simulation: Simulation, scene: ResolvedScene) {
  addSceneBodies3D(simulation, scene, { grow: fairGrow })
  return {
    capsule: addFloatingCapsule3D(simulation, 'player', { x: -2, y: 1.1, z: 0 }),
    life: createLife(6, { level: 'room', position2D: { x: -2, y: 0 } }),
    levels: createLevels('room'),
    memory: createRuleMemory(),
    play: createWorldPlay(),
    feel: createLandingFeel(),
  }
}
export type PlayRoomState = ReturnType<typeof begin>
export function playRoom(source: unknown = room, entries: readonly FeelEntry[] = []) {
  const scene = resolveScene(
    sceneKind3D({ components: { ...physicsComponents3D, ...worldComponents } }).schema.parse(source),
  )
  const game = defineGame<[], PlayRoomState>({
    modules: [physicsModule3D(engine), createFeel({ format: 1, id: 'feel', kind: 'feel', entries })],
    start: (_options, simulation) => begin(simulation, scene),
    update(things, simulation) {
      const { state } = simulation
      const { capsule, play, feel } = things
      if (isDown(simulation, 'appear'))
        appearAt(simulation, play, capsule, scene, 'start', worldQuery3D(simulation), state.tick)
      const target = scene.objects.find((item) => isDown(simulation, item.id))
      if (target) {
        placeBody3D(simulation, capsule.id, target.position3D)
        setBodyVelocity3D(simulation, capsule.id, { x: 0, y: 0, z: 0 })
      }
      updateFloatingCapsule(simulation, capsule)
      const jump = isDown(simulation, 'jump')
      moveFloatingCapsule3D(
        simulation,
        capsule,
        {
          direction3D: { x: Number(isDown(simulation, 'right')) - Number(isDown(simulation, 'left')), y: 0, z: 0 },
          jumpPressed: jump,
          jumpHeld: true,
          sprint: false,
        },
        state.tick,
      )
      updateWorldPlay(simulation, play, state, { ...things, scene, goals }, { fallBelow: -1 })
      updateLandingFeel(simulation, feel, capsule, state.tick, play.appearedAt)
    },
  })
  return { game, scene }
}
