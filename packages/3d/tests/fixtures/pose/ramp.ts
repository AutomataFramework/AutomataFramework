import type { WorldQuery3D } from '@automataframework/core'
export const angle = Math.PI / 12
export const ramp: WorldQuery3D = {
  ground({ x, y, z }) {
    const height = -x * Math.tan(angle)
    return {
      position3D: { x, y: height, z },
      normal3D: { x: Math.sin(angle), y: Math.cos(angle), z: 0 },
      distance: y - height,
      ground: 'wood',
      body: 'ramp',
    }
  },
  sweep: () => null,
  sight: () => null,
  areasAt: () => [],
}
export const target3D = { x: 1.14, y: 1.98, z: 0.54 }
export const intent = {
  stance: 'stand',
  reach: { hand: 'right', target3D, grip3D: { x: 0, y: 0, z: 0, w: 1 } },
  lookAt3D: target3D,
} as const
