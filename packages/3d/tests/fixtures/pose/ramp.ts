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

// Hold each end of the lift long enough to see the planted stance.
export function lift(tick: number) {
  const progress = Math.min(1, Math.max(0, (tick - 30) / 120))
  const amount = progress * progress * (3 - 2 * progress)
  const wrist3D = { x: 0.92 + 0.22 * amount, y: 1.58 + 1.29 * amount, z: 0.54 - 0.18 * amount }
  // Bendy's fingers extend 0.25 from the wrist and span 0.25 vertically.
  const box = { x: wrist3D.x + 0.275 + 0.18, y: wrist3D.y + 0.125, z: wrist3D.z }
  return { box, pose: { ...intent, lookAt3D: box, reach: { ...intent.reach, target3D: wrist3D } } }
}
