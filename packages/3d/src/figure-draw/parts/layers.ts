import { attachment } from '../../geometry/attachment.ts'
import type { Geometry } from '../../geometry/batches.ts'

export const coveredSkin = attachment<Geometry, boolean>()
export const allLayers = 0xffffffff

export function figureLayer3D(layer: unknown = 0) {
  if (typeof layer !== 'number' || !Number.isInteger(layer) || layer < 0 || layer > 31)
    throw new RangeError('A figure layer must be a whole number from 0 to 31.')
  return layer
}

export function layerMask3D(mask: number) {
  if (!Number.isInteger(mask) || mask < 0 || mask > allLayers)
    throw new RangeError('A figure layer mask must be a whole number from 0 to 4294967295.')
  return mask >>> 0
}
