import { layerMask3D } from './layers.ts'
import { type Owner, type FigureUpdate, registry3D, figure, checkPart, length } from './register.ts'
/**
 * Updates selected attributes of a registered figure.
 * @param owner - Renderer or simulation host that owns the resources.
 * @param id - Registered figure key.
 * @param changes - Attributes and layers to replace.
 */
export function updateFigure(owner: Owner, id: string, changes: FigureUpdate): void {
  if (changes.part === 'all') {
    if (!changes.mask || changes.mask.points || Object.keys(changes).length !== 2)
      throw Error('A whole figure update takes only a region mask.')
    const masks = (registry3D(owner).regionMasks ??= new Map())
    const { regions } = changes.mask
    if (regions) {
      length(id, 'mask.regions', 8, regions.length)
      masks.set(id, regions.slice())
    } else masks.delete(id)
    return
  }
  const { parts, dirty, draw, configure, count } = figure(owner, id)
  const index = changes.part ?? 0
  const current = parts[index]
  if (!Number.isInteger(index) || !current) throw new RangeError(`Figure "${id}" has no part ${index}.`)
  if (changes.replace && changes.replace.kind !== current.kind)
    throw new RangeError(`Figure "${id}" cannot change the kind of part ${index}.`)
  const part = changes.replace ? checkPart(id, changes.replace, count) : current
  const points = part.positions.length / 3
  if (changes.mask?.regions) length(id, 'mask.regions', 8, changes.mask.regions.length)
  if (changes.mask?.points) length(id, 'mask.points', points, changes.mask.points.length)
  const arrays: FigureUpdate = part
  const writes: (() => void)[] = []
  for (const name of ['positions', 'normals', 'rotations', 'scales', 'opacity', 'colors'] as const) {
    const values = changes[name]
    if (!values) continue
    const target = arrays[name]
    if (!target) throw Error(`Figure "${id}" cannot use ${name} on a ${part.kind} part.`)
    length(id, name, target.length, values.length)
    writes.push(() => target.set(values))
  }
  if (changes.regions) length(id, 'regions', part.positions.length / 3, changes.regions.length)
  if (changes.layerMask !== undefined) draw.layerMask = layerMask3D(changes.layerMask)
  parts[index] = part
  if (changes.regions) part.regions = new Uint8Array(changes.regions)
  if (changes.regions || changes.replace || changes.mask || changes.posed !== undefined) configure(index, changes)
  for (const write of writes) write()
  if (writes.length || changes.regions || changes.replace || changes.mask || changes.posed !== undefined)
    dirty.add(index)
}
/**
 * Releases a registered figure and removes its entry.
 * @param owner - Renderer or simulation host that owns the figure.
 * @param id - Registered figure key.
 */
export function releaseFigure(owner: Owner, id: string): void {
  figure(owner, id).release()
  registry3D(owner).figures.delete(id)
}
