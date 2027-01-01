import { BufferAttribute, BufferGeometry } from 'three/webgpu'
import type { Batch } from '../geometry/batches.ts'
import { bindCoverage } from '../figure-draw/parts/coverage.ts'
import { viewGeometry } from '../figure-draw/view-mask/index.ts'

// Build only on a pick that needs the original triangles under a material effect.
export function posedMesh(batch: Batch, skin: Float32Array, rows: Float32Array) {
  const { vertices } = batch.geometry
  const joints = new Uint32Array(skin.buffer, skin.byteOffset, skin.length)
  const positions = new Float32Array((vertices.length / 11) * 3)
  for (let point = 0; point < positions.length / 3; point++) {
    const start = point * 11
    for (let channel = 0; channel < 4; channel++) {
      const slot = point * 8 + channel
      const weight = skin[slot + 4]!
      if (!weight) continue
      for (let axis = 0; axis < 3; axis++) {
        const row = joints[slot]! * 12 + axis * 4
        const value =
          rows[row]! * vertices[start]! +
          rows[row + 1]! * vertices[start + 1]! +
          rows[row + 2]! * vertices[start + 2]! +
          rows[row + 3]!
        positions[point * 3 + axis]! += weight * value
      }
    }
  }
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(positions, 3))
  bindCoverage(geometry, batch.geometry)
  return viewGeometry(batch, geometry)
}
