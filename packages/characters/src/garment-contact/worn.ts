import { checkPoses } from '@automataframework/3d/bake'
import { cross, dot, normalize3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'
import { landmarks3D, point3D, type BodyMesh } from '../garment-cut/garment-fit.ts'
import { collarRows } from '../garment-sew/collar.ts'
import type { Garment3D } from '../recipe-outfit/outfit.ts'
import { clipRay, convexHull } from '../garment-support/hull.ts'
import { poseMatrices, relativeTo, type Segment } from '../garment-support/support.ts'

/** Thicken a triangle on both sides and across its three edges, including the open brim. */
function shellFacet(a: Vector3D, b: Vector3D, c: Vector3D, inset: number) {
  const normal = normalize3D(cross(subtract3D(b, a), subtract3D(c, a)))
  if (!dot(normal, normal)) return
  const plane = (point: Vector3D, axis: Vector3D) => ({ normal: axis, limit: dot(point, axis) + inset })
  const edge = (from: Vector3D, to: Vector3D) => plane(from, normalize3D(cross(subtract3D(to, from), normal)))
  return [plane(a, normal), plane(a, scale3D(normal, -1)), edge(a, b), edge(b, c), edge(c, a)]
}

type Shell = NonNullable<ReturnType<typeof shellFacet>>[]

/** Clip the ray to each padded facet and take the first contact across all poses. */
function innerSurface(facets: Shell) {
  return (origin: Vector3D, ray: Vector3D) => {
    let distance = Infinity
    for (const planes of facets) {
      const hit = clipRay(planes, origin, ray)
      if (hit) distance = Math.min(distance, hit.near)
    }
    return distance
  }
}

type Edge = { a: Vector3D; b: Vector3D; inset: number }

/** Intersect the vertical half-plane through the lock with the posed open edges of the hat. */
function brimContour(edges: Edge[]) {
  return (center: Vector3D, point: Vector3D) => {
    const ray = normalize3D({ x: point.x - center.x, y: 0, z: point.z - center.z })
    if (!ray.x && !ray.z) return { height: -Infinity, radius: Infinity }
    let height = Infinity,
      radius = Infinity
    const side = (p: Vector3D) => (p.x - center.x) * ray.z - (p.z - center.z) * ray.x
    for (const { a, b, inset } of edges) {
      const left = side(a),
        right = side(b)
      if (left * right > 0 || left === right) continue
      const t = left / (left - right)
      const x = a.x - center.x + (b.x - a.x) * t
      const z = a.z - center.z + (b.z - a.z) * t
      const distance = x * ray.x + z * ray.z
      if (distance <= 0) continue
      height = Math.min(height, a.y + (b.y - a.y) * t)
      radius = Math.min(radius, distance - inset)
    }
    return { height, radius }
  }
}

export type GarmentSupports = ReturnType<typeof garmentSupports>

type Layer = {
  positions: Float32Array
  indices: number[]
  joints: number[]
  weights: number[]
  patches: { name?: string; nu: number; nv: number }[]
  extraUVs: [number, number][]
}

function regions(mesh: Layer, panels: Garment3D['panels']) {
  const neck = new Set<number>(),
    hat = new Set<number>(),
    brim = new Set<number>()
  let first = 0
  for (const [i, { name, nu, nv }] of mesh.patches.entries()) {
    const panel = panels[i]
    const end = first + nu * nv
    for (let vertex = end - collarRows(name, nv, panel) * nu; vertex < end; vertex++) neck.add(vertex)
    if (panel?.on === 'hat')
      for (let vertex = first; vertex < end; vertex++) {
        hat.add(vertex)
        if (vertex < first + nu) brim.add(vertex)
      }
    first = end
  }
  for (const [i, [a, b]] of mesh.extraUVs.entries())
    for (const region of [neck, hat, brim]) if (region.has(a) && region.has(b)) region.add(first + i)
  return { neck, hat, brim }
}

/** Keep the union of collar positions and the intersection of the spaces inside hats, relative to the hair. */
export function garmentSupports(body: BodyMesh, layers: Layer[], outfit: Garment3D[]) {
  const head = body.rig.joints.findIndex(({ name }) => name === 'head')
  const joint = landmarks3D(body)
  const collars: Segment[] = []
  const rims: Vector3D[][] = []
  const facets: Shell = []
  const edges: Edge[] = []
  let brimY = -Infinity
  let matrices: number[][] | undefined
  for (const [index, mesh] of layers.entries()) {
    const { worn, layer, panels, thickness } = outfit[index]!
    if (!worn || layer === 0) continue
    const { neck, hat, brim } = regions(mesh, panels)
    if (!neck.size && !hat.size) continue
    matrices ??= poseMatrices(body, checkPoses(body.rig))
    const rest = (vertices: Set<number>) =>
      new Map([...vertices].map((vertex) => [vertex, point3D(mesh.positions, vertex * 3)]))
    if (neck.size) {
      let first = 0
      for (const { name, nu, nv } of mesh.patches) {
        if (name === 'collar') {
          const rim = Array.from({ length: nu }, (_, i) => {
            let point = point3D(mesh.positions, 3 * (first + i))
            for (let row = 1; row < nv; row++) {
              const next = point3D(mesh.positions, 3 * (first + row * nu + i))
              if (next.y > point.y) point = next
            }
            return point
          })
          rims.push(rim)
        }
        first += nu * nv
      }
      const original = rest(neck)
      const points = [...original.values()]
      for (const pose of matrices)
        for (const [vertex, start] of original) {
          const point = relativeTo(head, start, mesh, vertex, pose)
          const delta = subtract3D(point, start)
          if (dot(delta, delta) > 1e-10) points.push(point)
        }
      // Close the underside so a hanging tip cannot take a shortcut under the fall.
      const bottom = points.reduce((y, p) => Math.min(y, p.y), Infinity)
      const outline = points.map(({ x, z }) => ({ x, y: bottom, z }))
      collars.push(convexHull(['neck_01', 'head'], joint('neck_01'), joint('head'), points.concat(outline)))
    }
    if (!hat.size) continue
    const { indices } = mesh
    const original = rest(hat)
    for (const pose of [undefined, ...matrices]) {
      const vertices = pose
        ? new Map([...original].map(([vertex, start]) => [vertex, relativeTo(head, start, mesh, vertex, pose)]))
        : original
      if (
        pose &&
        ![...vertices].some(([vertex, point]) => {
          const delta = subtract3D(point, original.get(vertex)!)
          return dot(delta, delta) > 1e-10
        })
      )
        continue
      for (const vertex of brim) brimY = Math.max(brimY, vertices.get(vertex)!.y)
      for (let i = 0; i < indices.length; i += 3) {
        const a = vertices.get(indices[i]!),
          b = vertices.get(indices[i + 1]!),
          c = vertices.get(indices[i + 2]!)
        if (!a || !b || !c) continue
        const inset = thickness + 0.001
        for (let j = 0; j < 3; j++) {
          const from = indices[i + j]!,
            to = indices[i + ((j + 1) % 3)]!
          if (brim.has(from) && brim.has(to)) edges.push({ a: vertices.get(from)!, b: vertices.get(to)!, inset })
        }
        const facet = shellFacet(a, b, c, inset)
        if (facet) facets.push(facet)
      }
    }
  }
  return {
    collars,
    rims,
    hat: facets.length ? { brimY, inside: innerSurface(facets), brim: brimContour(edges) } : undefined,
  }
}
