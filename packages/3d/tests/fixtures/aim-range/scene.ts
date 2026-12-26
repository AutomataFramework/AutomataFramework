import type { Scene3D } from '../../../src/scene.ts'

const target = { aimTarget3D: { radius: 1 } }
export const range: Scene3D = {
  format: 1,
  kind: 'scene3D',
  id: 'aim-range',
  objects: [
    { id: 'row', position3D: { x: 0, y: 2, z: -10 } },
    { id: 'right', parent: 'row', position3D: { x: 4, y: 0, z: 0 }, components: target },
    {
      id: 'wall',
      position3D: { x: 0, y: 2, z: -5 },
      components: { body3D: { type: 'static', shapes: [{ shape: 'box', size3D: { x: 2, y: 4, z: 1 } }] } },
    },
    { id: 'middle', parent: 'row', components: target },
    {
      id: 'left',
      parent: 'row',
      position3D: { x: -4, y: 0, z: 0 },
      components: { ...target, body3D: { type: 'static', shapes: [{ shape: 'sphere', radius: 1 }] } },
    },
  ],
}
