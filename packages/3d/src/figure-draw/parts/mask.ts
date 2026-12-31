import { attachment } from '../../geometry/attachment.ts'
import type { Geometry } from '../../geometry/batches.ts'
import type { FigurePart, FigureMask } from './register.ts'

const cap = Symbol('cap region')
type Surface = Geometry & { [cap]?: number }
export const capRegion = (geometry: Surface) => geometry[cap]
export function setCap(geometry: Surface, region?: number) {
  if (region === undefined) delete geometry[cap]
  else geometry[cap] = region
}
export const visibility = attachment<Geometry, { bytes: Uint8Array<ArrayBuffer>; discard: boolean }>()

export function maskPart(geometry: Geometry, part: FigurePart, mask: FigureMask) {
  if (!mask.regions && !mask.points) {
    visibility.delete(geometry)
    return
  }
  const indices = part.kind === 'mesh' ? part.indices : undefined
  const bytes = new Uint8Array(indices?.length ?? part.positions.length / 3)
  let discard = !!mask.points
  for (let corner = 0; corner < bytes.length; corner++) {
    const point = indices?.[corner] ?? corner
    const region = part.regions?.[point] ?? 0
    const selected = !mask.regions || (mask.regions[region >>> 5]! >>> (region & 31)) & 1
    bytes[corner] = selected && mask.points?.[point] !== 0 ? 1 : 0
    if (corner % 3 && bytes[corner] !== bytes[corner - 1]) discard = true
  }
  visibility.set(geometry, { bytes, discard: part.kind === 'mesh' && discard })
}
