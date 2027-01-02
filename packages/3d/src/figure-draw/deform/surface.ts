import { attachment } from '../../geometry/attachment.ts'
import { Vector2 } from 'three/webgpu'
import type { GpuTexture, RenderOwner, ShaderSource, InputValue } from '@automataframework/core/render'
import { withSurface } from '../../shaders/figure-surface/overlays.ts'
import { channels3D } from '../../geometry/colour.ts'
import { type keeper3D, own } from '../../geometry/lifetime.ts'
import type { Geometry } from '../../geometry/batches.ts'
import { splatIndices } from '../splats/rows.ts'
import { cloudSurface, coveredSkin, garmentSamples, surfaceRecords } from '../parts/surface.ts'
import { surfaceState, type Picture } from '../overlays/overlays.ts'

type State = NonNullable<ReturnType<typeof surfaceState.get>>
function regionRows(state: State) {
  const rows = new Float32Array(4 * 256 * 8)
  state.layers.forEach((layer, slot) => {
    if (!layer) return
    for (let i = 0; i < 256; i++) {
      const row = layer.regions?.[i]
      const start = (256 * slot + i) * 8
      rows.set(row?.tint ? channels3D(row.tint) : [1, 1, 1], start)
      rows[start + 3] = row?.roughness ?? -1
      rows[start + 4] = row?.strength ?? 1
      rows[start + 5] = row?.metallic ?? -1
    }
  })
  return own(state.rowLifetime, rows)
}
export function surfacePictures(owner: RenderOwner, lifetime: ReturnType<typeof keeper3D>) {
  const make = (width: number, height: number) =>
    owner.texture('figure surface', { width, height, format: 'rgba8unorm', filter: 'linear', use: ['read'] })
  const textures = new WeakMap<Picture, GpuTexture>()
  return (source: Picture) => {
    const previous = textures.get(source)
    if (previous) return previous
    const { bytes, updates } = source
    const target = make(source.width, source.height)
    target.write(bytes)
    const patch: Parameters<typeof updates.add>[0] = ({ x, y, width, height }, pixels) => {
      const block = make(width, height)
      try {
        block.write(new Uint8Array(pixels))
        owner.renderer.copyTextureToTexture(block.texture, target.texture, null, new Vector2(x, y))
      } finally {
        block.destroy()
      }
    }
    updates.add(patch)
    textures.set(source, target)
    return lifetime.keep(
      target,
      0,
      () => {
        updates.delete(patch)
        textures.delete(source)
        target.destroy()
      },
      source,
    )
  }
}
const variants = attachment<ShaderSource, Map<string, ShaderSource>>()
export function bindSurface(
  source: ShaderSource,
  geometry: Geometry,
  inputs: Record<string, InputValue>,
  record: (rows: Float32Array) => GpuTexture,
  picture?: ReturnType<typeof surfacePictures>,
) {
  const state = surfaceState.get(geometry)
  const cloud = cloudSurface.get(geometry)
  if (!state || !picture) return source
  const atlas = !cloud || !!cloud.atlasUV
  const paint = state.layers.flatMap((layer, index) => (layer && (atlas || layer.regions) ? [index] : []))
  if (!paint.length && !state.wear.size) return source
  const projection = state.wear.size
    ? (state.project ??= garmentSamples(state.prepared.parts, state.prepared.layerMask))
    : state.project
  const { rows, layers } = surfaceRecords(geometry, splatIndices.get(geometry), projection)
  const wear = Array.from(state.wear.keys())
    .filter((layer) => layers.has(layer))
    .toSorted((a, b) => a - b)
  const covered = coveredSkin.get(geometry) ?? false
  if (!paint.length && !wear.length && !covered) return source
  inputs.surfacePoints = record(rows)
  if (paint.length) inputs.overlayRows = record((state.rows ??= regionRows(state)))
  if (atlas) for (const slot of paint) inputs['overlay' + slot] = picture(state.layers[slot]!.picture)
  for (const layer of wear) {
    const mask = state.wear.get(layer)!
    inputs['tear' + layer] = picture(mask.picture)
    inputs['threshold' + layer] = mask.threshold
  }
  const layersUsed = { splat: !!cloud, atlas, paint, wear, covered }
  const key = JSON.stringify(layersUsed)
  const held = variants.get(source) ?? new Map<string, ShaderSource>()
  if (!held.has(key)) held.set(key, withSurface(source, layersUsed))
  variants.set(source, held)
  return held.get(key)!
}
