import { rendererHost, type Renderer, type SimulationHost } from '@automataframework/core'
import { figureLayer3D } from './layers.ts'
import type { Lifetime } from '../../geometry/lifetime.ts'
import type { Rig } from '../../rig/rig.ts'
import type { Geometry, TextureSource } from '../../geometry/batches.ts'
import { jointLimit } from '../../geometry/rows.ts'
/** Each point has four joint indices and four weights that add up to one. */
export type FigurePoints = { joints: Uint16Array; weights: Float32Array; regions?: Uint8Array; layer?: number }
/** Stores a figure surface as skinned mesh geometry. */
export type FigureMesh = FigurePoints & {
  kind: 'mesh'
  /** Region byte whose removal reveals this cap. */
  capFor?: number
  /** Draws in `late-cards`, blended, after the finish. Its `layer` is its `order` there. Left out, the part is solid. */
  afterFinish?: boolean
  /** Rest-space XYZ deltas per original vertex, keyed by target name. */
  morphs?: Readonly<Record<string, Float32Array>>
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
  /** Atlas coordinates in file order, two per splat. */
  atlasUV?: Float32Array
  /** Garment layer hiding each point, or zero for an exposed point. */
  covered?: Uint8Array
  positions: Float32Array
  rotations: Float32Array
  scales: Float32Array
  opacity: Float32Array
  /** RGB or RGBA bytes per point. Coverage comes from opacity. */
  colors: Uint8Array
}
/** Supplies either a mesh or a point cloud for a figure. */
export type FigurePart = FigureMesh | FigureCloud
/** Intersects a 256-bit region set with one visibility byte per original point. */
export type FigureMask = { readonly regions?: Uint32Array; readonly points?: Uint8Array }
/** Selects attributes and layers to change on a figure part. */
export type FigureUpdate = Partial<
  Pick<FigureCloud, 'regions' | 'positions' | 'rotations' | 'scales' | 'opacity' | 'colors'>
> & {
  /** Replace a part with another of the same kind. Resets its mask unless supplied. */
  replace?: FigurePart
  /** Set visibility for this part. An empty mask shows all points. */
  mask?: FigureMask
  /** Supply model-space coordinates and bypass the rig and deformers. */
  posed?: boolean
  part?: number | 'all'
  layerMask?: number
  normals?: Float32Array
}
type Prepared = {
  clothLifetime: Lifetime
  draw: { layerMask: number; parts: Geometry[]; rig: Rig; order: number[] }
  upload(index: number): void
  configure(index: number, changes: FigureUpdate): void
  release(): void
}
type Live = Prepared & { count: number; parts: FigurePart[]; dirty: Set<number> }
type Registry = {
  figures: Map<string, Live>
  regionMasks?: Map<string, Uint32Array>
  prepare?: (id: string, parts: FigurePart[], rig: Rig) => Prepared
}
const key = Symbol('live figures')
export type Owner = Renderer | SimulationHost
export function registry3D(owner: Owner) {
  const host = ('shared' in owner ? rendererHost(owner) : owner) as SimulationHost & { [key]?: Registry }
  return (host[key] ??= { figures: new Map<string, Live>() })
}
export function figure(owner: Owner, id: string) {
  const value = registry3D(owner).figures.get(id)
  if (!value) throw Error(`Figure "${id}" is not registered.`)
  return value
}
export function length(id: string, name: string, expected: number, received: number) {
  if (expected !== received)
    throw new RangeError(`Figure "${id}" expected ${expected} values for ${name} but received ${received}.`)
}
export function checkPart(id: string, input: FigurePart, count: number) {
  figureLayer3D(input.layer)
  const afterFinish: unknown = Reflect.get(input, 'afterFinish')
  if (afterFinish !== undefined && (typeof afterFinish !== 'boolean' || (input.kind === 'cloud' && afterFinish)))
    throw new TypeError('Only figure meshes can draw afterFinish.')
  const part = Object.assign({}, input)
  for (const [name, value] of Object.entries(input))
    if (typeof value === 'object') Reflect.set(part, name, structuredClone(value))
  const points = part.positions.length / 3
  if (!Number.isInteger(points) || !points) throw Error(`Figure "${id}" needs three coordinates per point.`)
  if (part.joints.some((joint) => joint >= count)) throw Error(`Figure "${id}" uses a joint outside its rig.`)
  length(id, 'joints', points * 4, part.joints.length)
  length(id, 'weights', points * 4, part.weights.length)
  if (part.regions) length(id, 'regions', points, part.regions.length)
  if (part.kind === 'mesh') {
    if (part.capFor !== undefined && (!Number.isInteger(part.capFor) || part.capFor < 0 || part.capFor > 255))
      throw new RangeError('Use a region byte from 0 to 255 for a cap.')
    if (part.indices?.length === 0 || (part.indices?.length ?? points) % 3)
      throw new RangeError(`Figure "${id}" needs complete triangles.`)
    for (const [name, values] of Object.entries(part.morphs ?? {})) {
      length(id, 'morphs.' + name, points * 3, values.length)
      if (!name.trim() || values.some((value) => !Number.isFinite(value)))
        throw new RangeError('Invalid morph ' + name + ' on ' + id)
    }
    length(id, 'normals', points * 3, part.normals.length)
    if (part.uvs) length(id, 'uvs', points * 2, part.uvs.length)
    if (part.indices?.some((index) => index >= points)) throw Error(`Figure "${id}" uses a missing vertex.`)
    part.colors ??= new Uint8Array(points * 4).fill(255)
  } else {
    if (part.atlasUV) length(id, 'atlasUV', points * 2, part.atlasUV.length)
    if (part.covered) length(id, 'covered', points, part.covered.length)
    if (part.atlasUV?.some((value) => !Number.isFinite(value))) throw RangeError('Use finite atlas coordinates.')
    if (part.covered?.some((layer) => layer > 30)) throw RangeError('Use a covering layer from 0 to 30.')
    length(id, 'rotations', points * 4, part.rotations.length)
    length(id, 'scales', points * 3, part.scales.length)
    length(id, 'opacity', points, part.opacity.length)
  }
  if (part.kind !== 'cloud' || part.colors.length !== points * 3) length(id, 'colors', points * 4, part.colors!.length)
  return part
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
  const copies = inputs.map((input) => checkPart(id, input, count))
  figures.set(id, { count, parts: copies, dirty: new Set(), ...prepare(id, copies, rig) })
}
