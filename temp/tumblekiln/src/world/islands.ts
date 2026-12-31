// Islands and headlands far out in the sea.
import type { BuiltMesh } from '@automataframework/3d'
import { clamp, seededRandom } from '@automataframework/core'
import { courseEnd, place3D } from '../course.ts'
import { noise, seaHeight } from './ground.ts'
import { type Point, sheet } from './mesh.ts'

export function islands(): BuiltMesh[] {
  const random = seededRandom(88)
  return Array.from({ length: 15 }, (_, index) => {
    const x = -700 + ((index + random() * 0.7) / 15) * (courseEnd + 1500)
    const [z, wide, high] = [-1000 - random() * 1900, 130 + random() * 300, 60 + random() * 170]
    const middle = place3D(x, seaHeight - 6, z)
    // Three steps of haze: each row further out is paler.
    return sheet('isle-' + Math.min(2, Math.floor((-z - 1000) / 620)), 88, 18, (column, row): Point => {
      const angle = (column / 88) * Math.PI * 2
      const up = clamp(row / 18, 0, 0.999)
      const lump =
        1 +
        noise(Math.cos(angle) * 2.2 + index * 7, Math.sin(angle) * 2.2 + up * 1.5, 3) * 0.34 +
        // Spurs run down to the water.
        Math.abs(noise(Math.cos(angle) * 7 + index * 3, Math.sin(angle) * 7, 13)) * 0.3 * (1 - up)
      const far = wide * Math.cos((up * Math.PI) / 2) ** 0.75 * lump
      return {
        at: {
          x: middle.x + Math.sin(angle) * far * 1.5,
          y:
            middle.y +
            high *
              Math.sin((up * Math.PI) / 2) ** 0.8 *
              (1 + noise(Math.cos(angle) * 1.6 + index, Math.sin(angle) * 1.6 + 9, 6) * 0.42 * (1 - up ** 3)),
          z: middle.z + Math.cos(angle) * far * 0.7,
        },
        u: (column / 88) * 4,
        v: up,
        sky: 0.9,
      }
    })
  })
}
