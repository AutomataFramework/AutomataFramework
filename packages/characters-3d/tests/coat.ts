import assert from 'node:assert/strict'
import { normalize3D } from '@automataframework/core'
import { garmentIndex, outfitSlot } from '../../3d/src/features/bake-visibility/visibility.ts'
import type { Model3D } from '../../3d/src/features/gltf-meshes/model.ts'
import { strike } from './layers.ts'

const point = (values: number[], i: number) => ({ x: values[3 * i]!, y: values[3 * i + 1]!, z: values[3 * i + 2]! })

// Check the extra enclosure test against the outer surfaces, independently of its grid.
export function checkEnclosure(model: Model3D) {
  const layers = model.meshes
    .filter((mesh) => mesh.regions![0]! >= 16)
    .map((mesh) => ({
      region: mesh.regions![0]!,
      triangles: Array.from({ length: mesh.indices.length / 3 }, (_, i) =>
        mesh.indices.slice(i * 3, i * 3 + 3).map((k) => point(mesh.positions, k)),
      ),
    }))
  const hidden = garmentIndex(model)
  let removed = 0,
    kept = 0
  for (const mesh of model.meshes) {
    const slot = outfitSlot(mesh)
    if (slot !== 'body' && mesh.regions![0]! < 16) continue
    const contact = slot === 'shirt' || slot === 'legs' || slot === 'body'
    for (const i of new Set(mesh.indices)) {
      const origin = point(mesh.positions, i)
      const normal = normalize3D(point(mesh.normals, i))
      const region = mesh.regions![i]!
      if (contact && hidden(origin, normal, region, true)) continue
      if (!hidden(origin, normal, region, true, 'enclosure')) {
        kept++
        continue
      }
      removed++
      for (const axis of ['x', 'y', 'z'] as const)
        for (const delta of [-0.005, 0, 0.005]) {
          const start = { ...origin, [axis]: origin[axis] + delta }
          assert.ok(
            layers.some(
              (layer) => layer.region > region && layer.triangles.some((face) => strike(start, normal, face) < 0.065),
            ),
            slot + ' exposed vertex ' + i,
          )
        }
    }
  }
  assert.ok(kept > 100)
  return removed
}
