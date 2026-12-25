import type { BoneRows3D } from '../geometry/rows.ts'
import type { Batch3D } from '../geometry/batches.ts'

export type FigureBatch3D = Batch3D & {
  figure: string
  joints: BoneRows3D
  regionBuffer?: Uint8Array<ArrayBuffer>
  layer: number
  layerMask: number
  tag?: unknown
}

export function regionBytes3D(regions: Uint8Array, indices?: ArrayLike<number>) {
  return indices ? Uint8Array.from(indices, (point) => regions[point]!) : new Uint8Array(regions)
}

export function isFigureBatch3D(batch: Batch3D): batch is FigureBatch3D {
  return (
    'figure' in batch &&
    typeof batch.figure === 'string' &&
    !!batch.joints &&
    'layer' in batch &&
    typeof batch.layer === 'number' &&
    'layerMask' in batch &&
    typeof batch.layerMask === 'number'
  )
}
