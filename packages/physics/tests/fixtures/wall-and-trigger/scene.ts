import type { SimulationHost } from '@automataframework/core'
import { addBody3D, physics3D } from '../../../src/index.ts'
export const settings = physics3D({
  gravity3D: { x: 0, y: 0, z: 0 },
  layers: ['world', 'characters', 'things', 'areas'],
})
export function room(own: SimulationHost) {
  const size3D = { x: 4, y: 3, z: 0.4 }
  addBody3D(own, 'wall', { type: 'static', shapes: [{ shape: 'box', size3D }] }, { x: 0, y: 0, z: 0 })
  addBody3D(
    own,
    'tripwire',
    { type: 'static', shapes: [{ shape: 'box', size3D, sensor: true, layer: 'areas', mask: ['characters'] }] },
    { x: 5, y: 0, z: 0 },
  )
}
