import { partOf, type Context } from '@automataframework/core'
import { layerMask3D } from '../draw-list/layers.ts'
import type { Rig3D } from '../rig/rig.ts'
import type { TextureSource3D } from '../backend/texture.ts'
import { jointLimit3D } from '../bone-rows/rows.ts'

/** Each point has four joint indices and four weights that add up to one. */
export type FigurePoints3D = { joints: Uint16Array; weights: Float32Array; layer?: number }
export type FigureMesh3D = FigurePoints3D & {
  kind: 'mesh'
  positions: Float32Array
  normals: Float32Array
  uvs?: Float32Array
  /** RGBA bytes per vertex. */
  colors?: Uint8Array
  indices?: Uint32Array
  texture?: TextureSource3D
}
export type FigureCloud3D = FigurePoints3D & {
  kind: 'cloud'
  positions: Float32Array
  rotations: Float32Array
  scales: Float32Array
  opacity: Float32Array
  /** RGB or RGBA bytes per point. Coverage comes from opacity. */
  colors: Uint8Array
}
export type FigurePart3D = FigureMesh3D | FigureCloud3D
export type FigureUpdate3D = {
  part?: number
  layerMask?: number
  positions?: Float32Array
  normals?: Float32Array
  rotations?: Float32Array
  scales?: Float32Array
  opacity?: Float32Array
  colors?: Uint8Array
}

type Prepared = { draw: { layerMask: number }; upload(index: number): void; release(): void }
type Live = Prepared & { parts: FigurePart3D[]; dirty: Set<number> }
type Registry = {
  figures: Map<string, Live>
  prepare?: (id: string, parts: FigurePart3D[], count: number) => Prepared
}
const key = Symbol('live figures')
export const registry3D = (own?: Context) => partOf(key, (): Registry => ({ figures: new Map() }), own)
function figure(id: string) {
  const value = registry3D().figures.get(id)
  if (!value) throw Error(`Figure "${id}" is not registered.`)
  return value
}
function length(id: string, name: string, expected: number, received: number) {
  if (expected !== received)
    throw new RangeError(`Figure "${id}" expected ${expected} values for ${name} but received ${received}.`)
}
export function registerFigure3D(id: string, parts: FigurePart3D | readonly FigurePart3D[], rig: Rig3D): void {
  const { figures, prepare } = registry3D()
  if (!prepare) throw Error('Open the 3D stage before registering a figure.')
  const count = rig.joints.length
  if (count > jointLimit3D)
    throw Error(`Figure "${id}" has ${count} joints and can have at most ${jointLimit3D} joints.`)
  const inputs = 'kind' in parts ? [parts] : parts
  if (!inputs.length) throw Error(`Figure "${id}" needs at least one part.`)
  const copies = inputs.map((input) => {
    const part = Object.assign({}, input)
    for (const [name, value] of Object.entries(input)) {
      if (ArrayBuffer.isView(value)) Object.assign(part, { [name]: structuredClone(value) })
    }
    if (part.kind === 'mesh' && part.texture) part.texture = structuredClone(part.texture)
    const points = part.positions.length / 3
    if (!Number.isInteger(points) || !points) throw Error(`Figure "${id}" needs three coordinates per point.`)
    if (part.joints.some((joint) => joint >= count)) throw Error(`Figure "${id}" uses a joint outside its rig.`)
    length(id, 'joints', points * 4, part.joints.length)
    length(id, 'weights', points * 4, part.weights.length)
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
export function updateFigure3D(id: string, changes: FigureUpdate3D): void {
  const { parts, dirty, draw } = figure(id)
  const index = changes.part ?? 0
  const part = parts[index]
  if (!Number.isInteger(index) || !part) throw new RangeError(`Figure "${id}" has no part ${index}.`)
  const arrays: FigureUpdate3D = part
  const writes: (() => void)[] = []
  for (const name of ['positions', 'normals', 'rotations', 'scales', 'opacity', 'colors'] as const) {
    const values = changes[name]
    if (!values) continue
    const target = arrays[name]
    if (!target) throw Error(`Figure "${id}" cannot use ${name} on a ${part.kind} part.`)
    length(id, name, target.length, values.length)
    writes.push(() => target.set(values))
  }
  if (changes.layerMask !== undefined) draw.layerMask = layerMask3D(changes.layerMask)
  for (const write of writes) write()
  if (writes.length) dirty.add(index)
}
export function releaseFigure3D(id: string): void {
  figure(id).release()
  registry3D().figures.delete(id)
}
