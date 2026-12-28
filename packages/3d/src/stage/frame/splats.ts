import { Matrix4, Vector3 } from 'three/webgpu'
import type { Batch, Geometry } from '../../geometry/batches.ts'
import { depthOrder, splatOrder } from '../../figure-draw/splats/order/sort.ts'
import { splatRoot } from '../../figure-draw/splats/rows.ts'
import { split, translucent } from '../../figure-draw/splats/split.ts'
import { figureOffset } from '../../shaders/shared/layout.ts'
import type { FrameView3D } from '../../render-graph/types.ts'

function viewOf(frame: FrameView3D, batch: Batch, centre: Vector3) {
  const root = new Matrix4()
  if (batch.joints) {
    const matrix = splatRoot.get(batch.joints)
    if (matrix) root.fromArray(matrix)
  } else root.fromArray(frame.draws.projection).invert().multiply(new Matrix4().fromArray(batch.uniforms))
  const camera = new Vector3().copy(frame.camera.position3D)
  const distance = camera.distanceTo(centre.clone().applyMatrix4(root))
  const eye = camera.clone().applyMatrix4(root.clone().invert())
  const direction = new Vector3().copy(frame.camera.target3D).sub(camera).transformDirection(root.transpose())
  return { eye, direction, distance }
}

export function splatView() {
  const copies = new WeakMap<Geometry['vertices'], Map<number, ReturnType<typeof splatOrder>>>()
  let sort: ReturnType<typeof depthOrder> | undefined
  return (frame: FrameView3D, limit: number) => {
    const { draws } = frame
    const batches = []
    const solid: Batch[] = []
    for (const batch of draws.solid.draws) {
      const parts = split.get(batch.geometry)
      if (!parts) {
        solid.push(batch)
        continue
      }
      if (parts.solid) solid.push({ ...batch, geometry: parts.solid })
      batches.push({ batch, ...parts, ...viewOf(frame, batch, parts.centre) })
    }
    let splatSorts = 0
    let splatOrderBytes = 0
    let remaining = frame.quality === 'low' ? 0 : limit
    let total = 0
    const sorted = []
    for (const { batch, clear, eye, direction, centre } of batches.toSorted((a, b) => a.distance - b.distance)) {
      const draw = { ...batch, geometry: clear }
      const count = clear.vertices.length / 16
      total += count
      if (count > remaining) {
        translucent.set(draw, {})
        solid.push(draw)
        continue
      }
      remaining -= count
      const owner = batch.uniforms[figureOffset.owner]!
      let orders = copies.get(clear.vertices)
      if (!orders) copies.set(clear.vertices, (orders = new Map()))
      let current = orders.get(owner)
      if (!current) orders.set(owner, (current = splatOrder(clear.vertices)))
      const bytes = current.update((sort ??= depthOrder()), eye, direction, centre)
      if (bytes) splatSorts++
      splatOrderBytes += bytes
      translucent.set(draw, { order: current.order })
      sorted.push(draw)
    }
    if (batches.length) draws.solid = { ...draws.solid, draws: solid.concat(sorted.toReversed()) }
    const kept = frame.quality === 'low' ? 0 : limit - remaining
    const lowered =
      total > kept
        ? [{ pass: 'translucentSplats', from: total, to: kept, reason: 'Excess splat batches use ordered coverage.' }]
        : []
    return { splatSorts, splatOrderBytes, lowered }
  }
}
