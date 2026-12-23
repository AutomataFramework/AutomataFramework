import { createRuleMemory, type Game } from '@automataframework/core'
import { resolveScene3D, sceneKind3D } from '@automataframework/3d/scene'
import { createLife } from '@automataframework/extensions/life'
import { createLevels } from '@automataframework/extensions/levels'
import { goalsSchema } from '@automataframework/extensions/goals'
import {
  addFloatingCapsule3D,
  addSceneBodies3D,
  loadPhysics3D,
  moveFloatingCapsule3D,
  physicsComponents3D,
  placeBody3D,
  setBodyVelocity3D,
  startPhysics3D,
  worldQuery3D,
  updateFloatingCapsule3D,
} from '@automataframework/physics'
import { worldComponents3D, fairGrow3D } from '../../../src/index.ts'
import {
  appearAt3D,
  createLandingFeel3D,
  createWorldPlay3D,
  updateLandingFeel3D,
  updateWorldPlay3D,
} from '../../../src/play.ts'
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
export function playRoom(source: unknown = room) {
  const scene = resolveScene3D(
    sceneKind3D({ components: { ...physicsComponents3D, ...worldComponents3D } }).parse(source),
  )
  function init() {
    startPhysics3D(engine)
    addSceneBodies3D(scene, { grow: fairGrow3D })
    return {
      capsule: addFloatingCapsule3D('player', { x: -2, y: 1.1, z: 0 }),
      life: createLife(6, { level: 'room', position2D: { x: -2, y: 0 } }),
      levels: createLevels('room'),
      memory: createRuleMemory(),
      play: createWorldPlay3D(),
      feel: createLandingFeel3D(),
    }
  }
  const game: Game<ReturnType<typeof init>> = {
    init,
    update(state, inputs, simulation) {
      const { capsule, play, feel } = state.game
      const down = inputs[0]!.down
      if (down.includes('appear')) appearAt3D(play, capsule, scene, 'start', worldQuery3D(), state.tick)
      const target = scene.objects.find((item) => down.includes(item.id))
      if (target) {
        placeBody3D(capsule.id, target.position3D)
        setBodyVelocity3D(capsule.id, { x: 0, y: 0, z: 0 })
      }
      updateFloatingCapsule3D(capsule)
      const jump = down.includes('jump')
      moveFloatingCapsule3D(
        capsule,
        {
          direction3D: { x: Number(down.includes('right')) - Number(down.includes('left')), y: 0, z: 0 },
          jumpPressed: jump,
          jumpHeld: true,
          sprint: false,
        },
        state.tick,
      )
      updateWorldPlay3D(simulation, play, state, { ...state.game, scene, goals }, { fallBelow: -1 })
      updateLandingFeel3D(simulation, feel, capsule, state.tick, play.appearedAt)
      return state
    },
  }
  return { game, scene }
}
