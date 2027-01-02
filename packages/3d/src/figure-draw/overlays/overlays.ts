import { rendererHost, type SimulationHost } from '@automataframework/core'
import type { Geometry, TextureSource } from '../../geometry/batches.ts'
import { attachment } from '../../geometry/attachment.ts'
import { dispose, own, type Lifetime } from '../../geometry/lifetime.ts'
import { channels3D } from '../../geometry/colour.ts'
import type { Owner } from '../parts/register.ts'
import { coveredSkin } from '../parts/layers.ts'
import type { garmentSamples } from '../parts/surface.ts'

export type PreparedFigure = {
  selections?: WeakMap<Uint32Array, WeakMap<Float32Array, Geometry>>
  rig?: import('../../rig/rig.ts').Rig
  parts: Geometry[]
  order: number[]
  layerMask: number
  lifetime?: Lifetime
}
const key = Symbol('figure draws')
export function draws(owner: SimulationHost) {
  const host = owner as SimulationHost & { [key]?: Map<string, PreparedFigure> }
  return (host[key] ??= new Map<string, PreparedFigure>())
}

/** Specifies a figure colour as text. */
export type Colour = string
/** A layer of colour and optional material changes in figure atlas space. */
export type SurfaceOverlay = {
  readonly id: string
  /** RGBA texels. Alpha controls surface coverage. */
  readonly picture: TextureSource
  /** Overrides by region byte. Strength scales coverage from zero to one. */
  readonly regions?: Readonly<
    Record<number, { roughness?: number; metallic?: number; tint?: Colour; strength?: number }>
  >
}
type Rectangle = { x: number; y: number; width: number; height: number }
type Patch = (at: Rectangle, bytes: Uint8Array) => void
export type Picture = TextureSource & { updates: Set<Patch>; lifetime: Lifetime }
type Paint = { picture: Picture; regions: SurfaceOverlay['regions'] }
type SurfaceState = {
  layers: (Paint | undefined)[]
  wear: Map<number, { picture: Picture; threshold: number }>
  rowLifetime: Lifetime
  prepared: PreparedFigure
  rows?: Float32Array
  project?: ReturnType<typeof garmentSamples>
}
export const surfaceState = attachment<Geometry, SurfaceState>()
function surface(owner: Owner, figure: string) {
  const prepared = draws('shared' in owner ? rendererHost(owner) : owner).get(figure)
  if (!prepared?.parts.length) throw Error('Unknown figure ' + figure)
  const { parts, lifetime } = prepared
  const previous = surfaceState.get(parts[0]!)
  if (previous) return previous
  const state: SurfaceState = {
    layers: [],
    wear: new Map(),
    rowLifetime: new Set(),
    prepared,
  }
  for (const part of parts) surfaceState.set(part, state)
  lifetime?.add(() => {
    dispose(state.rowLifetime)
    for (const layer of state.layers) if (layer) dispose(layer.picture.lifetime)
    for (const mask of state.wear.values()) dispose(mask.picture.lifetime)
  })
  return state
}
export function wearLayers(parts: Geometry[], mask: number) {
  const state = parts[0] && surfaceState.get(parts[0])
  if (!state?.wear.size) return mask
  for (const part of parts) if (coveredSkin.get(part)) mask |= 1 << part.layer!
  return mask >>> 0
}
function checkLayer(layer: number) {
  if (!Number.isInteger(layer) || layer < 0 || layer > 3) throw RangeError('Choose overlay layer 0 to 3.')
}
function share(value: number) {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw RangeError('Expected a finite share from zero to one.')
}
function picture({ width, height, bytes }: TextureSource, mask = false): Picture {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    !(bytes instanceof Uint8Array) ||
    bytes.length !== width * height * (mask ? 1 : 4)
  )
    throw RangeError('Check picture dimensions and byte count.')
  const lifetime: Lifetime = new Set()
  const pixels = mask ? Uint8Array.from({ length: bytes.length * 4 }, (_, i) => bytes[i >>> 2]!) : new Uint8Array(bytes)
  return own(lifetime, { width, height, bytes: pixels, lifetime, updates: new Set<Patch>() })
}
/**
 * Sets one of four overlays. Higher numbers paint over lower ones.
 * @param owner - Renderer or simulation host holding the figure.
 * @param figure - Loaded or registered figure id.
 * @param layer - Overlay position, from zero to three.
 * @param overlay - Atlas picture and region settings, or null to clear.
 */
export function setFigureOverlay(
  owner: Owner,
  figure: string,
  layer: 0 | 1 | 2 | 3,
  overlay: SurfaceOverlay | null,
): void {
  checkLayer(layer)
  const state = surface(owner, figure)
  let paint: Paint | undefined
  if (overlay !== null) {
    if (typeof overlay.id !== 'string' || !overlay.id.trim()) throw RangeError('Give the overlay an id.')
    const { width, height } = overlay.picture
    const atlas = state.prepared.parts.find(
      (part) => part.texture && (part.texture.width > 1 || part.texture.height > 1),
    )?.texture
    if (atlas && ![1, 2, 4].some((scale) => width * scale === atlas.width && height * scale === atlas.height))
      throw RangeError('Use the atlas size, half size or quarter size.')
    for (const [id, row] of Object.entries(overlay.regions ?? {})) {
      if (!Number.isInteger(Number(id)) || String(Number(id)) !== id || Number(id) < 0 || Number(id) > 255)
        throw RangeError('Choose a region byte.')
      if (row.tint !== undefined) channels3D(row.tint)
      if (row.strength !== undefined) share(row.strength)
      if (row.roughness !== undefined) share(row.roughness)
      if (row.metallic !== undefined) share(row.metallic)
    }
    paint = { picture: picture(overlay.picture), regions: structuredClone(overlay.regions) }
  }
  const old = state.layers[layer]
  if (old) dispose(old.picture.lifetime)
  state.layers[layer] = paint
  dispose(state.rowLifetime)
  delete state.rows
}
/**
 * Writes only the given rectangle of an overlay.
 * @param owner - Renderer or simulation host holding the figure.
 * @param figure - Loaded or registered figure id.
 * @param layer - Occupied overlay position.
 * @param at - Top left texel and positive dimensions in the overlay picture.
 * @param bytes - Packed RGBA rows, four bytes per texel.
 */
export function paintFigureOverlay(
  owner: Owner,
  figure: string,
  layer: 0 | 1 | 2 | 3,
  at: { x: number; y: number; width: number; height: number },
  bytes: Uint8Array,
): void {
  checkLayer(layer)
  const target = surface(owner, figure).layers[layer]?.picture
  if (!target) throw Error('Set the overlay before painting it.')
  const { x, y, width, height } = at
  if (
    ![x, y, width, height].every(Number.isInteger) ||
    x < 0 ||
    y < 0 ||
    width < 1 ||
    height < 1 ||
    x + width > target.width ||
    y + height > target.height ||
    !(bytes instanceof Uint8Array) ||
    bytes.length !== width * height * 4
  )
    throw RangeError('Use a complete RGBA rectangle inside the overlay.')
  for (let row = 0; row < height; row++)
    target.bytes.set(bytes.subarray(row * width * 4, (row + 1) * width * 4), ((y + row) * target.width + x) * 4)
  for (const update of target.updates) update(at, bytes)
}
/**
 * Opens tears above a mask threshold and restores the garment when cleared.
 * @param owner - Renderer or simulation host holding the figure.
 * @param figure - Loaded or registered figure id.
 * @param layer - Garment layer from one to thirty.
 * @param mask - One byte per garment texel and a threshold from zero to one, or null.
 */
export function wearGarment(
  owner: Owner,
  figure: string,
  layer: number,
  mask: { picture: TextureSource; threshold: number } | null,
): void {
  if (!Number.isInteger(layer) || layer < 1 || layer > 30) throw RangeError('Choose a garment layer from 1 to 30.')
  const state = surface(owner, figure)
  if (mask) share(mask.threshold)
  const next = mask && { picture: picture(mask.picture, true), threshold: mask.threshold }
  const old = state.wear.get(layer)
  if (old) dispose(old.picture.lifetime)
  if (next) state.wear.set(layer, next)
  else state.wear.delete(layer)
}
