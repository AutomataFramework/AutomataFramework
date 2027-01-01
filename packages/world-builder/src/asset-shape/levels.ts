import type { Model } from '@automataframework/3d/scene'
import { MeshoptSimplifier } from 'meshoptimizer'
export const triangles = (meshes: Model['meshes']) => meshes.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0)

// Preparation and validation are synchronous once the baker is loaded.
await MeshoptSimplifier.ready
type Mesh = Model['meshes'][number]

function reduce(mesh: Mesh, target: number, record?: (indices: number[], error: number) => void) {
  // Skin bindings live in separate accessors. Keep their original vertex order and indices.
  if (mesh.attributes.JOINTS_0 !== undefined || mesh.indices.length <= target) return mesh
  const { positions, coordinates, normals, colours } = mesh
  const width = (colours.length * 3) / positions.length
  const weights = [
    ...(coordinates.length ? [1, 1] : []),
    ...(normals.length ? [0.5, 0.5, 0.5] : []),
    ...Array<number>(width).fill(1),
  ]
  const identical = new Map<string, number>()
  const original: number[] = []
  const attributes: number[] = [],
    points: number[] = []
  const seams = new Map<string, number>()
  const locked = new Uint8Array(positions.length / 3)
  const indices = Uint32Array.from(mesh.indices, (index) => {
    const point = positions.slice(index * 3, index * 3 + 3)
    const values = [
      ...coordinates.slice(index * 2, index * 2 + 2),
      ...normals.slice(index * 3, index * 3 + 3),
      ...colours.slice(index * width, index * width + width),
    ]
    const key = [...point, ...values].join(',')
    const known = identical.get(key)
    if (known !== undefined) return known
    const slot = original.push(index) - 1
    identical.set(key, slot)
    points.push(...point)
    attributes.push(...values)
    const previous = seams.get(point.join(','))
    if (previous !== undefined) locked[previous] = locked[slot] = 1
    seams.set(point.join(','), slot)
    return slot
  })
  for (const axis of [0, 1, 2])
    for (const sign of [-1, 1]) {
      const at = (slot: number) => sign * points[slot * 3 + axis]!
      locked[indices.reduce((best, slot) => (at(slot) > at(best) ? slot : best))] = 1
    }
  const vertices = new Float32Array(points)
  const [result, error] = MeshoptSimplifier.simplifyWithAttributes(
    indices,
    vertices,
    3,
    new Float32Array(attributes),
    weights.length,
    weights,
    locked.subarray(0, original.length),
    target,
    1,
    ['LockBorder'],
  )
  if (!result.length) return mesh
  if (record) {
    record(
      Array.from(result, (slot) => original[slot]!),
      error * MeshoptSimplifier.getScale(vertices, 3),
    )
    return mesh
  }
  const kept = [...new Set(result)]
  const offsets = new Map(kept.map((slot, index) => [slot, index]))
  const copy = (values: number[], stride: number) =>
    kept.flatMap((slot) => values.slice(original[slot]! * stride, (original[slot]! + 1) * stride))
  return {
    ...mesh,
    positions: copy(positions, 3),
    normals: copy(normals, 3),
    coordinates: copy(coordinates, 2),
    colours: copy(colours, width),
    indices: Array.from(result, (slot) => offsets.get(slot)!),
  }
}

export function simplify(meshes: Mesh[], limit: number) {
  const total = triangles(meshes)
  if (total <= limit) return meshes
  return meshes.map((mesh) => reduce(mesh, 3 * Math.max(1, Math.floor((mesh.indices.length * limit) / (3 * total)))))
}

export function levelChain(meshes: Mesh[], count: number) {
  const chain: { indices: number[][]; error: number }[] = []
  let total = triangles(meshes)
  let error = 0
  for (let level = 1; level <= count; level++) {
    const indices = meshes.map((mesh) => {
      let reduced = mesh.indices
      const target = 3 * Math.max(1, Math.floor(mesh.indices.length / (3 * 2 ** level)))
      reduce(mesh, target, (result, deviation) => {
        reduced = result
        error = Math.max(error, deviation)
      })
      return reduced
    })
    const size = indices.reduce((sum, part) => sum + part.length / 3, 0)
    if (size >= total) continue
    total = size
    error = Math.max(error, (chain.at(-1)?.error ?? 0) + 1e-7)
    chain.push({ indices, error })
  }
  return chain
}
