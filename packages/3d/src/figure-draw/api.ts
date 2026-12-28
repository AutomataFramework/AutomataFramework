import { rendererHost, type Renderer, type SimulationHost } from '@automataframework/core'
import { layerMask3D } from '../draw/layers.ts'
import type { Rig } from '../rig/rig.ts'
import type { TextureSource } from '../geometry/batches.ts'
import { jointLimit } from '../geometry/rows.ts'
/** Each point has four joint indices and four weights that add up to one. */
export type FigurePoints = { joints: Uint16Array; weights: Float32Array; regions?: Uint8Array; layer?: number }
/** Stores a figure surface as skinned mesh geometry. */
export type FigureMesh = FigurePoints & {
  kind: 'mesh'
  positions: Float32Array
  normals: Float32Array
  uvs?: Float32Array
  /** RGBA bytes per vertex. */
  colors?: Uint8Array
  indices?: Uint32Array
  texture?: TextureSource
}
/** Stores a figure surface as a cloud of oriented points. */
export type FigureCloud = FigurePoints & {
  kind: 'cloud'
  positions: Float32Array
  rotations: Float32Array
  scales: Float32Array
  opacity: Float32Array
  /** RGB or RGBA bytes per point. Coverage comes from opacity. */
  colors: Uint8Array
}
/** Supplies either a mesh or a point cloud for a figure. */
export type FigurePart = FigureMesh | FigureCloud
/** Selects attributes and layers to change on a figure part. */
export type FigureUpdate = Partial<
  Pick<FigureCloud, 'regions' | 'positions' | 'rotations' | 'scales' | 'opacity' | 'colors'>
> & {
  part?: number
  layerMask?: number
  normals?: Float32Array
}
type Prepared = {
  draw: { layerMask: number }
  upload(index: number): void
  regions(index: number, values: Uint8Array): void
  release(): void
}
type Live = Prepared & { parts: FigurePart[]; dirty: Set<number> }
type Registry = {
  figures: Map<string, Live>
  prepare?: (id: string, parts: FigurePart[], count: number) => Prepared
}
const key = Symbol('live figures')
type Owner = Renderer | SimulationHost
export function registry3D(owner: Owner) {
  const host = ('shared' in owner ? rendererHost(owner) : owner) as SimulationHost & { [key]?: Registry }
  return (host[key] ??= { figures: new Map<string, Live>() })
}
function figure(owner: Owner, id: string) {
  const value = registry3D(owner).figures.get(id)
  if (!value) throw Error(`Figure "${id}" is not registered.`)
  return value
}
function length(id: string, name: string, expected: number, received: number) {
  if (expected !== received)
    throw new RangeError(`Figure "${id}" expected ${expected} values for ${name} but received ${received}.`)
}
/**
 * Registers figure surfaces and their rig for drawing.
 * @param owner - Renderer or simulation host that owns the figure.
 * @param id - Lookup key for the figure.
 * @param parts - Mesh or cloud surfaces.
 * @param rig - Skeleton driving the surfaces.
 */
export function registerFigure(owner: Owner, id: string, parts: FigurePart | readonly FigurePart[], rig: Rig): void {
  const { figures, prepare } = registry3D(owner)
  if (!prepare) throw Error('Open the 3D stage before registering a figure.')
  const count = rig.joints.length
  if (count > jointLimit) throw Error(`Figure "${id}" has ${count} joints and can have at most ${jointLimit} joints.`)
  const inputs = 'kind' in parts ? [parts] : parts
  if (!inputs.length) throw Error(`Figure "${id}" needs at least one part.`)
  const copies = inputs.map((input) => {
    const part = Object.assign({}, input)
    for (const [name, value] of Object.entries(input))
      if (typeof value === 'object' && name !== 'regions') Reflect.set(part, name, structuredClone(value))
    const points = part.positions.length / 3
    if (!Number.isInteger(points) || !points) throw Error(`Figure "${id}" needs three coordinates per point.`)
    if (part.joints.some((joint) => joint >= count)) throw Error(`Figure "${id}" uses a joint outside its rig.`)
    length(id, 'joints', points * 4, part.joints.length)
    length(id, 'weights', points * 4, part.weights.length)
    if (part.regions) length(id, 'regions', points, part.regions.length)
    if (part.kind === 'mesh') {
      length(id, 'normals', points * 3, part.normals.length)
      if (part.uvs) length(id, 'uvs', points * 2, part.uvs.length)
      if (part.indices?.some((index) => index >= points)) throw Error(`Figure "${id}" uses a missing vertex.`)
      part.colors ??= new Uint8Array(points * 4).fill(255)
    } else {
      length(id, 'rotations', points * 4, part.rotations.length)
      length(id, 'scales', points * 3, part.scales.length)
      length(id, 'opacity', points, part.opacity.length)
    }
    if (part.kind !== 'cloud' || part.colors.length !== points * 3)
      length(id, 'colors', points * 4, part.colors!.length)
    return part
  })
  figures.set(id, { parts: copies, dirty: new Set(), ...prepare(id, copies, count) })
}
/**
 * Updates selected attributes of a registered figure.
 * @param owner - Renderer or simulation host that owns the resources.
 * @param id - Registered figure key.
 * @param changes - Attributes and layers to replace.
 */
export function updateFigure(owner: Owner, id: string, changes: FigureUpdate): void {
  const { parts, dirty, draw, regions } = figure(owner, id)
  const index = changes.part ?? 0
  const part = parts[index]
  if (!Number.isInteger(index) || !part) throw new RangeError(`Figure "${id}" has no part ${index}.`)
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
  if (changes.regions) regions(index, changes.regions)
  for (const write of writes) write()
  if (writes.length || changes.regions) dirty.add(index)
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
