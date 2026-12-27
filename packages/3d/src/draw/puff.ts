import type { Renderer } from '@automataframework/core'
import { ticksFromSeconds, type Vector3D } from '@automataframework/core'
import { drawBox } from './commands.ts'

/**
 * Age in simulation ticks since the puff appeared.
 * @param renderer - Renderer for the current view.
 * @param position3D - Centre of the puff.
 * @param age - Ticks since the effect began.
 */
export function drawPuff(renderer: Renderer, position3D: Vector3D, age: number) {
  const progress = age / ticksFromSeconds(0.4)
  if (progress < 0 || progress >= 1) return
  const radius = 0.15 + progress * 0.55
  const size = 0.12 * (1 - progress)
  for (let index = 0; index < 6; index++) {
    const angle = (index * Math.PI) / 3
    drawBox(renderer, {
      position3D: {
        x: position3D.x + radius * Math.cos(angle),
        y: position3D.y + 0.06 + progress * 0.18,
        z: position3D.z + radius * Math.sin(angle),
      },
      scale3D: { x: size, y: size, z: size },
      color: '#e4d7be',
    })
  }
}
