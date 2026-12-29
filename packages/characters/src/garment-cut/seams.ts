import { add3D, normalize3D } from '@automataframework/core'
import { point3D, type fitGarment } from './garment-fit.ts'
import type { Garment3D } from '../recipe-outfit/outfit.ts'

/**
 * Joins fitted garment panels along their seams.
 * @param grid - Fitted panel grid.
 * @param seams - Edges to join.
 */
export function stitchGarment(grid: ReturnType<typeof fitGarment>, seams: Garment3D['seams'] = []) {
  const parent = grid.ease.map((_, i) => i)
  function root(i: number) {
    while (i !== parent[i]) i = parent[i]!
    return i
  }
  const free = new Map(grid.edges)
  const pins = new Set(grid.pins),
    trim = new Set<number>()
  for (const {
    join: [first, second],
    trim: paint,
  } of seams) {
    free.delete(first)
    free.delete(second)
    const other = grid.edges.get(second)!
    grid.edges.get(first)!.forEach((vertex, i) => {
      parent[root(other[i]!)] = root(vertex)
      pins.add(vertex)
      if (paint) trim.add(vertex)
    })
  }
  for (const [name, left] of free) {
    if (!name.endsWith('.u0')) continue
    const other = name.slice(0, -1) + '1',
      right = free.get(other)
    if (
      !right ||
      !left.every((a, k) => {
        const b = right[k]!
        let distance = 0
        for (let axis = 0; axis < 3; axis++)
          distance += (grid.positions[3 * a + axis]! - grid.positions[3 * b + axis]!) ** 2
        return distance < 1e-8
      })
    )
      continue
    left.forEach((a, k) => {
      parent[root(right[k]!)] = root(a)
    })
    free.delete(name)
    free.delete(other)
  }
  const groups = new Map<number, number[]>()
  for (let i = 0; i < parent.length; i++) {
    const key = root(i)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(i)
  }
  const remap: number[] = [],
    positions: number[] = [],
    normals: number[] = [],
    ease: number[] = []
  const joints: number[] = [],
    weights: number[] = [],
    coordinates: number[] = []
  for (const members of groups.values()) {
    const index = ease.length
    const position = { x: 0, y: 0, z: 0 },
      normal = { ...position }
    for (const vertex of members) {
      remap[vertex] = index
      add3D(position, point3D(grid.positions, 3 * vertex), position)
      add3D(normal, point3D(grid.normals, 3 * vertex), normal)
    }
    positions.push(position.x / members.length, position.y / members.length, position.z / members.length)
    normalize3D(normal, normal)
    normals.push(normal.x, normal.y, normal.z)
    ease.push(Math.max(...members.map((i) => grid.ease[i]!)))
    const first = members[0]!
    joints.push(...grid.joints.slice(4 * first, 4 * first + 4))
    weights.push(...grid.weights.slice(4 * first, 4 * first + 4))
    coordinates.push(...grid.coordinates.slice(2 * first, 2 * first + 2))
  }
  const vertex = (i: number) => remap[i]!
  const shared = (ids: Set<number>) => [...new Set([...ids].map(vertex))]
  const links = grid.links.map(([a, b]) => [vertex(a), vertex(b)] as const)
  return {
    thickness: grid.thickness,
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    joints,
    weights,
    ease,
    coordinates,
    links,
    indices: grid.indices.map(vertex),
    pins: shared(pins),
    trim: shared(trim),
    remap,
    free: new Map([...free].map(([key, row]) => [key, row.map(vertex)])),
  }
}
