import { fixtureRenderer } from '../../../../3d/tests/lib/renderer.ts'
import { camera3D, clear3D, drawBox3D } from '../../../../3d/src/index.ts'
import type { Game, Manifest } from '@automataframework/core'
import { addBody3D, bodyPosition3D, bodyRotation3D, startPhysics3D, type PhysicsEngine3D } from '../../../src/index.ts'

export const manifest: Manifest = {
  format: 1,
  id: 'falling-boxes',
  name: 'Falling boxes',
  size: [480, 360],
  languages: ['en'],
  start: 'play',
  content: [],
  assets: [],
}
const floor = { x: 12, y: 0.5, z: 7 }
const ramp = { x: 3.8, y: 0.24, z: 3 }
const trigger = { x: 4.5, y: 0.12, z: 2 }
const cube = { x: 1, y: 1, z: 1 }
const angle = Math.PI / 24

function drawBody(id: string, scale3D: typeof cube, color: string, owner: number) {
  drawBox3D(fixtureRenderer(), {
    position3D: bodyPosition3D(id),
    rotation3D: bodyRotation3D(id),
    scale3D,
    color,
    owner,
  })
}

export function fallingBoxes(engine: PhysicsEngine3D, count = 3): Game<number> {
  return {
    init() {
      startPhysics3D(engine)
      addBody3D('floor', { type: 'fixed', shapes: [{ shape: 'box', size3D: floor }] }, { x: 0, y: -0.25, z: 0 })
      addBody3D(
        'ramp',
        { type: 'fixed', shapes: [{ shape: 'box', size3D: ramp, ground: 'wood' }] },
        { x: -3.4, y: 0.62, z: 0 },
        { x: 0, y: 0, z: -Math.sin(angle), w: Math.cos(angle) },
      )
      addBody3D(
        'trigger',
        { type: 'fixed', shapes: [{ shape: 'box', size3D: trigger, sensor: true }] },
        { x: 1.7, y: 0, z: 0 },
      )
      for (let index = 0; index < count; index++) {
        addBody3D(
          'box' + index,
          { type: 'dynamic', lockRotation: true, shapes: [{ shape: 'box', size3D: cube }] },
          { x: 0.2 + 1.5 * (index % 3), y: 4 + index * 0.8, z: 0 },
        )
      }
      return 0
    },
    update: (state) => state,
    draw() {
      clear3D(fixtureRenderer(), '#17253c')
      camera3D(fixtureRenderer(), { position3D: { x: 0, y: 7, z: 13 }, target3D: { x: 0, y: 2.5, z: 0 } })
      drawBody('floor', floor, '#50708b', 1)
      drawBody('ramp', ramp, '#ffd173', 2)
      drawBody('trigger', trigger, '#55e1c2', 3)
      for (let index = 0; index < count; index++)
        drawBody('box' + index, cube, ['#ff8756', '#ffbd56', '#ff686a'][index % 3]!, 4 + index)
    },
  }
}
