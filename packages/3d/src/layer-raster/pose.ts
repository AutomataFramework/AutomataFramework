import { compose, type Matrix4 } from '../geometry/matrix.ts'
import type { Splats } from '../models/splats.ts'
const origin = { x: 0, y: 0, z: 0 }
export function ellipsoids({ positions, rotations, scales, matrix, count }: Splats) {
  const axes = new Float64Array(count * 9)
  const centres = Float64Array.from(positions)
  const local: Matrix4 = new Float32Array(16)
  for (let i = 0; i < count; i++) {
    const j = i * 4,
      k = i * 3
    const rotation = { x: rotations[j]!, y: rotations[j + 1]!, z: rotations[j + 2]!, w: rotations[j + 3]! }
    const size = { x: scales[k]!, y: scales[k + 1]!, z: scales[k + 2]! }
    compose(origin, rotation, size, local)
    for (let axis = 0; axis < 3; axis++)
      for (let row = 0; row < 3; row++) {
        const value =
          matrix[row]! * local[4 * axis]! +
          matrix[row + 4]! * local[4 * axis + 1]! +
          matrix[row + 8]! * local[4 * axis + 2]!
        axes[i * 9 + axis * 3 + row] = value
        if (!axis)
          centres[k + row] =
            matrix[row]! * positions[k]! +
            matrix[row + 4]! * positions[k + 1]! +
            matrix[row + 8]! * positions[k + 2]! +
            matrix[row + 12]!
      }
  }
  return { axes, centres }
}
