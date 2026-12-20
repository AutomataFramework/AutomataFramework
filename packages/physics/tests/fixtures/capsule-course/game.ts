import type { Game, Manifest } from '@automataframework/core'
import { camera3D, clear3D, drawBox3D, drawCapsule3D, drawLandingMark3D } from '../../../../3d/src/index.ts'
import {
  addBody3D,
  addFloatingCapsule3D,
  bodyPosition3D,
  bodyRotation3D,
  capsuleRotation3D,
  landingMark3D,
  moveFloatingCapsule3D,
  startPhysics3D,
  updateFloatingCapsule3D,
  worldQuery3D,
  type PhysicsEngine3D,
  type FloatingCapsule3D,
} from '../../../src/index.ts'

export const manifest: Manifest = {
  format: 1,
  id: 'capsule-course',
  name: 'Capsule course',
  size: [480, 360],
  languages: ['en'],
  start: 'play',
  content: [],
  assets: [],
}
function platform(id: string, x: number, y: number, width: number, color: string, angle = 0) {
  return { id, position3D: { x, y: y - 0.5, z: 0 }, size3D: { x: width, y: 1, z: 4 }, color, angle }
}
const course = [
  platform('floor', 1, 0, 8, '#397d87'),
  platform('ramp', 7, 0.4, 4.2, '#eca955', 0.2),
  platform('ledge', 10, 0.8, 2, '#548fa3'),
  platform('first', 11.75, 1, 1.5, '#397d87'),
  platform('second', 13.25, 1.2, 1.5, '#548fa3'),
  platform('finish', 20, 1.2, 8, '#39a798'),
]
export function capsuleCourse(engine: PhysicsEngine3D): Game<{ capsule: FloatingCapsule3D; held: boolean }> {
  return {
    init() {
      startPhysics3D(engine)
      for (const { id, position3D, size3D, angle } of course)
        addBody3D(id, { type: 'fixed', shapes: [{ shape: 'box', size3D, ground: id }] }, position3D, {
          x: 0,
          y: 0,
          z: Math.sin(angle / 2),
          w: Math.cos(angle / 2),
        })
      return { capsule: addFloatingCapsule3D('player', { x: 0, y: 1.1, z: 0 }), held: false }
    },
    update(state, inputs) {
      const { capsule, held } = state.game
      const [x, z] = inputs[0]?.sticks.move ?? [0, 0]
      const jumpHeld = inputs[0]?.down.includes('jump') ?? false
      updateFloatingCapsule3D(capsule)
      moveFloatingCapsule3D(
        capsule,
        { direction3D: { x, y: 0, z }, jumpHeld, jumpPressed: jumpHeld && !held, sprint: false },
        state.tick,
      )
      state.game.held = jumpHeld
      if (bodyPosition3D('player').y < -5) state.outcome = 'lose'
      return state
    },
    draw({ game: { capsule } }) {
      const position3D = bodyPosition3D('player')
      const x = position3D.x * 0.75 + 2
      clear3D('#17253c')
      camera3D({ position3D: { x, y: 6, z: 10 }, target3D: { x, y: 1.5, z: 0 } })
      for (const { id, size3D, color } of course)
        drawBox3D({ position3D: bodyPosition3D(id), rotation3D: bodyRotation3D(id), scale3D: size3D, color })
      drawCapsule3D({
        position3D,
        rotation3D: capsuleRotation3D(capsule),
        scale3D: { x: 0.6, y: 0.6, z: 0.6 },
        color: '#ff7954',
      })
      const mark = landingMark3D(capsule, worldQuery3D())
      if (mark) drawLandingMark3D(mark)
    },
  }
}
