import { clamp } from '@automataframework/core'
import { InstancedBufferAttribute, Vector3 } from 'three/webgpu'

const turn = Math.cos(Math.PI / 90)
const lastKey = 65535

/** Scatter from the front of each bucket so equal depths keep their file order. */
export function depthOrder() {
  const counts = new Uint32Array(lastKey + 1)
  let depths = new Float64Array(0)
  return (vertices: Float32Array, direction: Vector3, order: Uint32Array, index = (i: number) => i) => {
    if (depths.length < order.length) depths = new Float64Array(order.length)
    let near = Infinity
    let far = -Infinity
    const { x, y, z } = direction
    for (let i = 0; i < order.length; i++) {
      const row = index(i) * 16
      const depth = x * vertices[row]! + y * vertices[row + 1]! + z * vertices[row + 2]!
      depths[i] = depth
      near = Math.min(near, depth)
      far = Math.max(far, depth)
    }
    const scale = far === near ? 0 : lastKey / (far - near)
    counts.fill(0)
    for (let i = 0; i < order.length; i++) {
      const key = clamp(Math.round((far - depths[i]!) * scale), 0, lastKey)
      depths[i] = key
      counts[key]!++
    }
    let start = 0
    for (let key = 0; key < counts.length; key++) {
      const count = counts[key]!
      counts[key] = start
      start += count
    }
    for (let i = 0; i < order.length; i++) order[counts[depths[i]!]!++] = index(i)
  }
}

type Span = { start: number; count: number }

export function splatOrder(vertices: Float32Array) {
  const indices = new Uint32Array(vertices.length / 16)
  const order = new InstancedBufferAttribute(indices, 1)
  const lastEye = new Vector3()
  const lastDirection = new Vector3()
  let threshold = 0
  let sorted = false
  const full = { start: 0, count: indices.length }
  let current: Span | undefined, leaving: Span | undefined
  function update(
    sort: ReturnType<typeof depthOrder>,
    eye: Vector3,
    direction: Vector3,
    centre: Vector3,
    next: Span = full,
    previous?: Span,
  ) {
    sorted = false
    if (
      next === current &&
      previous === leaving &&
      (previous || (direction.dot(lastDirection) >= turn && eye.distanceToSquared(lastEye) <= threshold))
    )
      return 0
    const count = next.count + (previous?.count ?? 0)
    const active = indices.subarray(0, count)
    if (leaving && !previous && current === next) {
      let slot = 0
      for (const index of indices.subarray(0, next.count + leaving.count))
        if (index >= next.start && index < next.start + next.count) active[slot++] = index
    } else {
      sorted = true
      sort(vertices, direction, active, (i) => (i < next.count ? next.start + i : previous!.start + i - next.count))
      lastDirection.copy(direction)
      lastEye.copy(eye)
      threshold = (0.02 * eye.distanceTo(centre)) ** 2
    }
    current = next
    leaving = previous
    order.clearUpdateRanges()
    order.addUpdateRange(0, count)
    order.needsUpdate = true
    return active.byteLength
  }
  return { order, update, sorted: () => sorted }
}
