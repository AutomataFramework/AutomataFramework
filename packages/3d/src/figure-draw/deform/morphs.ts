import type { Geometry } from '../../geometry/batches.ts'
import { attachment } from '../../geometry/attachment.ts'
import type { FigureMesh } from '../parts/register.ts'
import type { FigureDeformer } from './types.ts'
import { morphPoint } from '../../shaders/shared/deform/morph.ts'

export const morphs: FigureDeformer = { id: 'morphs', stage: 'beforeSkin', order: 0, node: morphPoint }
export const morphTargets = attachment<Geometry, NonNullable<FigureMesh['morphs']>>()
export function bindMorphs(geometry: Geometry, targets: FigureMesh['morphs'], indices?: ArrayLike<number>) {
  if (!targets || !Object.keys(targets).length) {
    morphTargets.delete(geometry)
    return
  }
  const expanded = Object.entries(targets).map(([id, deltas]) => [
    id,
    indices
      ? Float32Array.from({ length: indices.length * 3 }, (_, i) => deltas[indices[Math.floor(i / 3)]! * 3 + (i % 3)]!)
      : deltas,
  ])
  morphTargets.set(geometry, Object.fromEntries(expanded))
}
export function writeMorphs(geometry: Geometry, weights: Record<string, number>, rows: Float32Array) {
  rows.fill(0)
  const targets = morphTargets.get(geometry)
  for (const [id, weight] of Object.entries(weights)) {
    if (!targets || !weight || !Object.hasOwn(targets, id)) continue
    const deltas = targets[id]!
    for (let i = 0; i < deltas.length; i++) {
      const slot = Math.floor(i / 3) * 4 + (i % 3)
      rows[slot] = rows[slot]! + weight * deltas[i]!
    }
  }
  for (let i = 0; i < rows.length / 4; i++) rows[i * 4 + 3] = geometry.regions?.[i] ?? 0
}
