import { Matrix4, Vector3 } from 'three/webgpu'
import type { Batch } from '../../geometry/batches.ts'
import { depthOrder, splatOrder } from '../../figure-draw/splats/order/sort.ts'
import { surfaceState } from '../../figure-draw/overlays/overlays.ts'
import { preparedLevels } from '../../figure-draw/splats/levels.ts'
import { splatRoot } from '../../figure-draw/splats/rows.ts'
import { transition, translucent } from '../../figure-draw/splats/split.ts'
import { splatLod3D, type SplatLod3D } from '../../figure-draw/render/shared.ts'
import { figureOffset } from '../../shaders/shared/layout.ts'
import type { FrameView3D } from '../../render-graph/types.ts'

type Region = NonNullable<ReturnType<typeof preparedLevels.get>>[number]
type Copy = { level?: number; leaving?: number; frame: number; order?: ReturnType<typeof splatOrder> }

function viewOf(frame: FrameView3D, batch: Batch) {
  const root = new Matrix4()
  const projection = new Matrix4().fromArray(frame.draws.projection)
  if (batch.joints) {
    const matrix = splatRoot.get(batch.joints)
    if (matrix) root.fromArray(matrix)
  } else root.copy(projection).invert().multiply(new Matrix4().fromArray(batch.uniforms))
  const camera = new Vector3().copy(frame.camera.position3D)
  const eye = camera.clone().applyMatrix4(root.clone().invert())
  const direction = new Vector3().copy(frame.camera.target3D).sub(camera).transformDirection(root.clone().transpose())
  const clip = projection.multiply(root)
  return { eye, direction, clip, distance: (centre: Vector3) => camera.distanceTo(centre.clone().applyMatrix4(root)) }
}

function projectedSize(frame: FrameView3D, clip: Matrix4, { minimum, maximum }: Region) {
  const point = new Vector3()
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity
  for (let corner = 0; corner < 8; corner++) {
    point.set(
      corner & 1 ? maximum.x : minimum.x,
      corner & 2 ? maximum.y : minimum.y,
      corner & 4 ? maximum.z : minimum.z,
    )
    const matrix = clip.elements
    if (matrix[3] * point.x + matrix[7] * point.y + matrix[11] * point.z + matrix[15] <= 0) return Infinity
    point.applyMatrix4(clip)
    left = Math.min(left, point.x)
    right = Math.max(right, point.x)
    bottom = Math.min(bottom, point.y)
    top = Math.max(top, point.y)
  }
  return Math.max((right - left) * frame.width, (top - bottom) * frame.height) / 2
}

function select(copy: Copy, pixels: number, lod: SplatLod3D | undefined, lessMotion: boolean) {
  if (copy.frame === 8 || lessMotion) delete copy.leaving
  if (copy.leaving === undefined) {
    const next = splatLod3D(pixels, lod, copy.level)
    if (!lessMotion && copy.level !== undefined && next !== copy.level) {
      copy.leaving = copy.level
      copy.frame = 0
    }
    copy.level = next
  }
  return copy.leaving === undefined ? 1 : copy.frame++ / 7
}

function exposed(batch: Batch, region: Region) {
  return !region.covered || surfaceState.get(batch.geometry)?.wear.has(region.covered)
}
// These passes bypass solid/translucent splitting. They still need the original points by covering layer.
function exposedSplats(batches: Batch[]) {
  if (!batches.some((batch) => preparedLevels.get(batch.geometry)?.some((region) => region.covered))) return batches
  return batches.flatMap((batch) => {
    const regions = preparedLevels.get(batch.geometry)
    if (!regions?.some((region) => region.covered)) return [batch]
    return regions
      .filter((region) => exposed(batch, region))
      .map((region) => Object.assign({}, batch, { geometry: region.full! }))
  })
}
export function splatView() {
  const copies = new WeakMap<Region, Map<number, Copy>>()
  let sort: ReturnType<typeof depthOrder> | undefined
  return (frame: FrameView3D, limit: number, lod?: SplatLod3D, lessMotion = false) => {
    const { draws } = frame
    if (draws.raw) draws.raw = exposedSplats(draws.raw)
    for (const group of draws.late ?? []) group.draws = exposedSplats(group.draws)
    for (const group of draws.faded ?? []) group.draws = exposedSplats(group.draws)
    const batches = []
    const solid: Batch[] = []
    for (const batch of draws.solid.draws) {
      const regions = preparedLevels.get(batch.geometry)
      if (!regions) {
        solid.push(batch)
        continue
      }
      const view = viewOf(frame, batch)
      const owner = batch.uniforms[figureOffset.owner]!
      for (const region of regions) {
        if (!exposed(batch, region)) continue
        let owners = copies.get(region)
        if (!owners) copies.set(region, (owners = new Map()))
        let copy = owners.get(owner)
        if (!copy) owners.set(owner, (copy = { frame: 0 }))
        const share = select(copy, projectedSize(frame, view.clip, region), lod, lessMotion)
        const next = region.levels[copy.level!]!
        const old = copy.leaving === undefined ? undefined : region.levels[copy.leaving]
        const previous = old === next ? undefined : old
        const weight = previous ? share : 1
        for (const level of [previous, next]) {
          if (!level?.solid) continue
          const draw = { ...batch, geometry: level.solid }
          transition.set(draw, [weight, 0, Number(level === next), 0])
          solid.push(draw)
        }
        const count = next.count + (previous?.count ?? 0)
        if (count)
          batches.push({
            batch,
            region,
            view,
            copy,
            next,
            previous,
            weight,
            count,
            distance: view.distance(region.centre),
          })
      }
    }
    let splatSorts = 0
    let splatOrderBytes = 0
    let remaining = frame.quality === 'low' ? 0 : limit
    let total = 0
    const sorted = []
    for (const { batch, region, view, copy, next, previous, weight, count } of batches.toSorted(
      (a, b) => a.distance - b.distance,
    )) {
      const geometry = region.clear
      total += count
      if (count > remaining) {
        for (const part of [previous, next]) {
          if (!part?.count) continue
          const draw = { ...batch, geometry }
          transition.set(draw, [weight, next.start, next.start + next.count, part.start])
          translucent.set(draw, { count: part.count, span: part })
          solid.push(draw)
        }
        continue
      }
      remaining -= count
      const current = (copy.order ??= splatOrder(geometry.vertices))
      const bytes = current.update((sort ??= depthOrder()), view.eye, view.direction, region.centre, next, previous)
      if (current.sorted()) splatSorts++
      splatOrderBytes += bytes
      const draw = { ...batch, geometry }
      transition.set(draw, [weight, next.start, next.start + next.count, 0])
      translucent.set(draw, { order: current.order, count })
      sorted.push(draw)
    }
    draws.solid = { ...draws.solid, draws: solid.concat(sorted.toReversed()) }
    const kept = frame.quality === 'low' ? 0 : limit - remaining
    const lowered =
      total > kept
        ? [{ pass: 'translucentSplats', from: total, to: kept, reason: 'Excess splat batches use ordered coverage.' }]
        : []
    return { splatSorts, splatOrderBytes, lowered }
  }
}
