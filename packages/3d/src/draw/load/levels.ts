import { length3D } from '@automataframework/core'
import { z } from 'zod'
import { attachment } from '../../geometry/attachment.ts'
import type { Geometry } from '../../geometry/batches.ts'
import { vertices3D, type Model } from '../../models/model.ts'

const record = z.array(z.object({ error: z.number().positive(), indices: z.int().nonnegative() })).max(3)
type Level = { geometry: Geometry; error: number }
export const meshLevels = attachment<Geometry, { radius: number; levels: Level[] }>()

export function attachLevels(model: Model, parts: Geometry[]) {
  if (!model.meshes.some(({ extras }) => extras && typeof extras === 'object' && 'detailLevels' in extras)) return
  let radius = 0
  for (const { positions } of model.meshes)
    for (let i = 0; i < positions.length; i += 3)
      radius = Math.max(radius, length3D({ x: positions[i]!, y: positions[i + 1]!, z: positions[i + 2]! }))
  for (const [index, mesh] of model.meshes.entries()) {
    const { extras } = mesh
    if (!extras || typeof extras !== 'object' || !('detailLevels' in extras)) continue
    const geometry = parts[index]!
    const levels = [{ geometry, error: 0 }]
    for (const entry of record.parse(extras.detailLevels)) {
      const indices = model.accessor(entry.indices)
      if (
        entry.error <= levels.at(-1)!.error ||
        indices.length % 3 ||
        indices.some((slot) => !Number.isInteger(slot) || slot < 0 || slot * 3 >= mesh.positions.length)
      )
        throw Error('Invalid mesh detail level.')
      levels.push({ error: entry.error, geometry: { ...geometry, vertices: vertices3D({ ...mesh, indices }) } })
    }
    meshLevels.set(geometry, { radius, levels })
  }
}
