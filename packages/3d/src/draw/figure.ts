import { attachment } from '../geometry/attachment.ts'
import type { BoneRows } from '../geometry/rows.ts'
import type { Batch } from '../geometry/batches.ts'
export type SheetRows = {
  slot: number
  attribute: ReturnType<import('@automataframework/core').RenderType<'owner'>['buffer']>['attribute']
}
export const sheetRows = attachment<Float32Array, SheetRows>()
export const secondaryRows = attachment<Float32Array, Float32Array>()
export const posedRows = attachment<Batch['geometry'], BoneRows>()
/** Extends a draw batch with a figure's joints and region data. */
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
/**
 * Checks whether a draw batch contains figure attributes.
 * @param batch - Batch to inspect.
 */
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
