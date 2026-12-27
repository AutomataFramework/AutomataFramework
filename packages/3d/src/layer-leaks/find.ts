import { type Model, readGlb } from '../models/model.ts'
import { readSplats } from '../models/splats.ts'
import { binding, deform, ellipsoids, posesFor, rigFor, transforms } from './pose.ts'
import { compareLayers, type LayerLeak } from './report.ts'
import { directions, view } from './raster.ts'
import { radii, type Cloud } from './cover.ts'

function wardrobe(model: Model) {
  const { automataLayerMask: mask } = (model.source.extras ?? {}) as { automataLayerMask?: number }
  const parts = model.meshes
    .flatMap((mesh) => {
      const extras = mesh.extras as
        { automataLayer?: number; automataSlot?: string; automataLayerOrder?: number } | undefined
      const slot = extras?.automataLayer ?? 0
      if (mask !== undefined && !((mask >>> slot) & 1)) return []
      const name = extras?.automataSlot ?? (slot ? 'layer-' + slot : 'body')
      // Hair occludes clothes, but it isn't an outer garment.
      const order = slot === 0 ? -1 : slot === 31 && name === 'hair' ? Infinity : (extras?.automataLayerOrder ?? slot)
      return [{ mesh, slot, name, order }]
    })
    .toSorted((left, right) => left.order - right.order)
  const layers = [{ name: 'body', order: -1 }]
  const regions = new Map<number, number>()
  const slots = new Map([[0, 0]])
  const surfaces = parts.map(({ mesh, slot, name, order }) => {
    const layer = slots.get(slot) ?? layers.push({ name, order }) - 1
    slots.set(slot, layer)
    regions.set(16 + slot, layer)
    if (mesh.regions) for (const region of mesh.regions) regions.set(region, layer)
    const { JOINTS_0, WEIGHTS_0 } = mesh.attributes
    const skin =
      JOINTS_0 !== undefined && WEIGHTS_0 !== undefined
        ? { joints: model.accessor(JOINTS_0), weights: model.accessor(WEIGHTS_0) }
        : undefined
    return { mesh, skin, layer }
  })
  return { layers, regions, surfaces }
}

function prepareCloud(bytes: Uint8Array, regions: Map<number, number>, rig: ReturnType<typeof rigFor>) {
  const result = readSplats('splats', bytes)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const model = result.value
  const order = binding(model, rig)
  const parts = model.splats.map((part) => Object.assign(ellipsoids(part), { part }))
  const count = parts.reduce((sum, { part }) => sum + part.count, 0)
  const layers = new Uint16Array(count),
    opacity = new Float32Array(count)
  let offset = 0
  for (const { part } of parts) {
    for (let i = 0; i < part.count; i++) {
      layers[offset] = regions.get(part.regions?.[i] ?? 0) ?? 0
      opacity[offset++] = part.opacity[i]!
    }
  }
  return (matrices: number[] | undefined): Cloud => {
    const positions = new Float64Array(count * 3),
      axes = new Float64Array(count * 9)
    let start = 0
    for (const { centres, axes: rest, part } of parts) {
      const posed = rest.slice()
      const skin = part.joints && part.weights ? { joints: part.joints, weights: part.weights } : undefined
      positions.set(deform(centres, skin, order, matrices, posed), start * 3)
      axes.set(posed, start * 9)
      start += part.count
    }
    return { positions, axes, layers, opacity, radius: radii(axes) }
  }
}

/**
 * Compare the visible layers of a dressed GLB and its optional splat bake.
 * @param mesh - Source mesh bytes.
 * @param splats - Baked splats to compare.
 * @param options - Poses and image dimensions for inspection.
 */
export function findLayerLeaks(
  mesh: Uint8Array,
  splats?: Uint8Array,
  options?: { poses?: readonly string[]; width?: number; height?: number },
): readonly LayerLeak[] {
  const { width = 256, height = 512 } = options ?? {}
  if (![width, height].every((value) => Number.isInteger(value) && value >= 3 && value <= 4096))
    throw new RangeError('Use whole picture dimensions from 3 to 4096 pixels.')
  const result = readGlb('mesh', mesh)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const model = result.value
  const { layers, regions, surfaces } = wardrobe(model)
  if (layers.length === 1) return []
  const rig = rigFor(model)
  const order = binding(model, rig)
  const prepare = splats && prepareCloud(splats, regions, rig)
  const leaks: LayerLeak[] = []
  for (const pose of options?.poses ?? posesFor(rig)) {
    const matrices = transforms(rig, pose)
    const posed = surfaces.map(({ mesh: part, skin, layer }) => ({
      positions: deform(part.positions, skin, order, matrices),
      indices: part.indices,
      layer,
    }))
    const cloud = prepare?.(matrices)
    for (const direction of directions) {
      const frame = view(posed, direction, { width, height })
      for (const leak of compareLayers(frame, posed, layers, cloud))
        leaks.push({ pose, direction: direction.name, ...leak })
    }
  }
  return leaks
}
