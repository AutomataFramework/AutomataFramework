import type { BoneRows } from '../geometry/rows.ts'
import type { Batch } from '../geometry/batches.ts'

export type FigureBatch = Batch & {
  figure: string
  joints: BoneRows
  regionBuffer?: Uint8Array<ArrayBuffer>
  layer: number
  layerMask: number
  tag?: unknown
}

export function regionBytes3D(regions: Uint8Array, indices?: ArrayLike<number>) {
  return indices ? Uint8Array.from(indices, (point) => regions[point]!) : new Uint8Array(regions)
}

export function isFigureBatch(batch: Batch): batch is FigureBatch {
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
