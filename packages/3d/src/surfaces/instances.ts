import { figureOffset } from '../shaders/shared/layout.ts'
import { compose3D, type Matrix4 } from '../geometry/matrix.ts'
import type { Batch3D } from '../geometry/batches.ts'
import type { Placement3D } from './surfaces.ts'

type Box = { placement: Placement3D; batch: Batch3D }
export function groupBoxes(projection: Matrix4) {
  const runs: Box[][] = []
  const groups = new Map<string, Box[]>()
  return {
    add(draws: Batch3D[], batch: Batch3D, placement: Placement3D) {
      const key = JSON.stringify([
        placement.material,
        batch.shading,
        batch.bark,
        ...batch.uniforms.slice(figureOffset.sunWeight, figureOffset.cutout),
        ...batch.uniforms.slice(figureOffset.sunDirection),
      ])
      let group = groups.get(key)
      // Display values blend in submission order.
      if (!group || (batch.shading === 'raw' && draws.at(-1) !== group[0]!.batch)) {
        group = []
        runs.push(group)
        groups.set(key, group)
        draws.push(batch)
      }
      group.push({ batch, placement })
    },
    finish() {
      for (const group of runs) {
        if (group.length === 1) continue
        const first = group[0]!.batch
        const rows = new Float32Array(group.length * 16)
        for (const [index, { placement, batch }] of group.entries()) {
          const matrix = compose3D(placement.position3D, placement.rotation3D, placement.scale3D)
          for (let axis = 0; axis < 3; axis++) {
            const offset = index * 16 + axis * 4
            rows.set(matrix.subarray(axis * 4, axis * 4 + 3), offset)
            rows[offset + 3] = matrix[12 + axis]!
          }
          rows.set(batch.uniforms.subarray(figureOffset.tint, figureOffset.sunDirection), index * 16 + 12)
        }
        first.instances = rows
        first.uniforms.set(projection)
        first.uniforms.set(compose3D({ x: 0, y: 0, z: 0 }).subarray(0, 12), figureOffset.normals)
        first.uniforms.fill(1, figureOffset.tint, figureOffset.owner)
      }
    },
  }
}
