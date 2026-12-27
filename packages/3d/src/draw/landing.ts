import type { Renderer, WorldHit3D } from '@automataframework/core'
import { drawPlane } from './commands.ts'

/**
 * Draws a landing marker aligned with the hit surface.
 * @param renderer - Renderer for the current view.
 */
export function drawLandingMark(renderer: Renderer, { position3D, normal3D }: WorldHit3D) {
  const { x, y, z } = normal3D
  const divisor = 1 + y
  const segments = 32
  for (let index = 0; index < segments; index++) {
    const angle = (index * 2 * Math.PI) / segments
    const across = Math.sin(angle),
      forward = Math.cos(angle)
    const along = x * across + z * forward
    const half = Math.sqrt(divisor / 2)
    const side = Math.sin(angle / 2),
      front = Math.cos(angle / 2)
    drawPlane(renderer, {
      position3D: {
        x: position3D.x + 0.4 * (across - (x * along) / divisor) + 0.01 * x,
        y: position3D.y - 0.4 * along + 0.01 * y,
        z: position3D.z + 0.4 * (forward - (z * along) / divisor) + 0.01 * z,
      },
      rotation3D: {
        x: (z * front + x * side) / (2 * half),
        y: half * side,
        z: (z * side - x * front) / (2 * half),
        w: half * front,
      },
      scale3D: { x: 0.095, y: 1, z: 0.12 },
      color: '#ffe791',
    })
  }
}
