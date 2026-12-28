import { automaticWidth } from '../check-poses/limits.ts'
import { selectedPoses } from '../check-poses/poses.ts'
import type { BoneMap } from '../rig/human.ts'
import { type Model, readGlb } from '../models/model.ts'
import { readSplats } from '../models/splats.ts'
import { binding, restPose, rigFor, skinPose, transforms } from '../check-poses/skin.ts'
import { ellipsoids } from './pose.ts'
import { compareLayers, rasterPair, workspace, type LayerLeak } from './report.ts'
import { directions, pairs, view } from '../check-poses/views.ts'
import { extent, ink } from './cover.ts'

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

function prepareCloud(bytes: Uint8Array, regions: Map<number, number>, rest: ReturnType<typeof restPose>) {
  const result = readSplats('splats', bytes)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const model = result.value
  const order = binding(model, rest.rig)
  const count = model.splats.reduce((sum, part) => sum + part.count, 0)
  const layers = new Uint16Array(count),
    opacity = new Float32Array(count)
  const positions = new Float64Array(count * 3),
    axes = new Float64Array(count * 9),
    radius = new Float64Array(count)
  let offset = 0
  const updates = model.splats.map((part) => {
    const { centres, axes: local } = ellipsoids(part)
    const end = offset + part.count
    const target = {
      positions: positions.subarray(offset * 3, end * 3),
      axes: axes.subarray(offset * 9, end * 9),
      radius: radius.subarray(offset, end),
    }
    opacity.set(part.opacity, offset)
    part.covered?.forEach((layer, i) => {
      if (layer) opacity[offset + i] = 0
    })
    for (let i = 0; i < part.count; i++) layers[offset++] = regions.get(part.regions?.[i] ?? 0) ?? 0
    return skinPose(rest, order, part, { positions: centres, axes: local }, target, extent)
  })
  return { positions, axes, layers, opacity, radius, updates }
}

/**
 * Compare the visible layers of a dressed GLB and its optional splat bake.
 * @param mesh - Source mesh bytes.
 * @param splats - Baked splats to compare.
 * @param options - Select joint names, poses and picture dimensions. Defaults to 256 by 512.
 * Use width `auto` for the calibrated bake report.
 */
export function findLayerLeaks(
  mesh: Uint8Array,
  splats?: Uint8Array,
  options?: { boneMap?: BoneMap; poses?: readonly string[]; width?: number | 'auto'; height?: number },
): readonly LayerLeak[] {
  const dimensions = [options?.width === 'auto' ? 256 : (options?.width ?? 256), options?.height ?? 512]
  if (!dimensions.every((value) => Number.isInteger(value) && value >= 3 && value <= 4096))
    throw new RangeError('Use whole picture dimensions from 3 to 4096 pixels.')
  const result = readGlb('mesh', mesh)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const model = result.value
  const { layers, regions, surfaces } = wardrobe(model)
  if (layers.length === 1) return []
  const rig = rigFor(model)
  const poses = selectedPoses(rig, options?.poses, options?.boneMap)
  const width = options?.width === 'auto' ? automaticWidth(poses.length) : (options?.width ?? 256)
  const height = options?.height ?? (options?.width === 'auto' ? 2 * width : 512)
  const rest = restPose(rig)
  const order = binding(model, rig)
  const posed = surfaces.map(({ mesh: part, skin, layer }) => {
    const positions = new Float64Array(part.positions.length)
    const update = skinPose(rest, order, skin, { positions: Float64Array.from(part.positions) }, { positions })
    return { positions, indices: part.indices, layer, update, moved: false }
  })
  const cloud = splats && prepareCloud(splats, regions, rest)
  const scratch = workspace(width * height, layers, posed)
  const paint = cloud && ink({ width, height }, layers.length, cloud.radius.length)
  const leaks: LayerLeak[] = []
  for (const { name: pose, rotations } of poses) {
    const joint = rotations.findIndex((value, i) => rest.rotations[i] !== value) >> 2
    const matrices = transforms(rig, rotations)
    for (const surface of posed) surface.moved = surface.update(joint, matrices)
    if (cloud) for (const update of cloud.updates) update(joint, matrices)
    const results: ReturnType<typeof compareLayers>[] = []
    for (const [first, second] of pairs) {
      const frame = view(posed, directions[first]!, { width, height })
      rasterPair(frame, posed, scratch)
      results[first] = compareLayers(frame, layers, scratch, false, cloud, paint)
      const opposite = view(posed, directions[second]!, { width, height }, frame)
      results[second] = compareLayers(opposite, layers, scratch, true, cloud, paint)
    }
    for (const [index, group] of results.entries())
      for (const leak of group) leaks.push({ pose, direction: directions[index]!.name, ...leak })
  }
  return leaks
}
