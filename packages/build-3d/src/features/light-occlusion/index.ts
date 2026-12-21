import { cross3D, dot3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { BuiltScene3D } from '@automataframework/3d/scene'

export function vertex3D(values: Float32Array, index: number) {
  return { x: values[index]!, y: values[index + 1]!, z: values[index + 2]! }
}
export function along(origin: Vector3D, direction: Vector3D, distance: number) {
  return {
    x: origin.x + direction.x * distance,
    y: origin.y + direction.y * distance,
    z: origin.z + direction.z * distance,
  }
}
type Face = { id: number; a: Vector3D; ab: Vector3D; ac: Vector3D; normal: Vector3D; min: Vector3D; max: Vector3D }
type Branch = { min: Vector3D; max: Vector3D } & ({ faces: Face[] } | { left: Branch; right: Branch })
const axes = ['x', 'y', 'z'] as const
function bounds(points: Vector3D[], choose: typeof Math.min, initial: number) {
  const result = { x: initial, y: initial, z: initial }
  for (const point of points) for (const axis of axes) result[axis] = choose(result[axis], point[axis])
  return result
}
function split(faces: Face[]): Branch {
  const min = bounds(
    faces.map((face) => face.min),
    Math.min,
    Infinity,
  )
  const max = bounds(
    faces.map((face) => face.max),
    Math.max,
    -Infinity,
  )
  if (faces.length <= 6) return { min, max, faces }
  const size = subtract3D(max, min)
  const axis = axes.reduce((best, key) => (size[key] > size[best] ? key : best))
  const centre = (face: Face) => face.min[axis] + face.max[axis]
  faces.sort((a, b) => centre(a) - centre(b) || a.id - b.id)
  const middle = Math.floor(faces.length / 2)
  return { min, max, left: split(faces.slice(0, middle)), right: split(faces.slice(middle)) }
}
export type Occlusion3D = ReturnType<typeof lightOcclusion3D>
function movingOwners(anatomy?: Uint8Array) {
  const moving = new Set<number>()
  if (anatomy) {
    const file = Buffer.from(anatomy)
    const { extras } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
    for (const { id, kit } of extras?.instances ?? [])
      if (kit === 'door-leaf' || kit === 'shutters') moving.add(extras.owners['anatomy:' + id])
  }
  return moving
}
export function lightOcclusion3D(scene: BuiltScene3D, assets: readonly Float32Array[] = [], anatomy?: Uint8Array) {
  const faces: Face[] = []
  const moving = movingOwners(anatomy)
  const fixed = scene.meshes.filter((mesh) => !moving.has(mesh.owner) && !mesh.material?.startsWith('decal-'))
  for (const positions of [...fixed.map((mesh) => mesh.positions), ...assets])
    for (let index = 0; index < positions.length; index += 9) {
      const a = vertex3D(positions, index),
        b = vertex3D(positions, index + 3),
        c = vertex3D(positions, index + 6)
      const ab = subtract3D(b, a),
        ac = subtract3D(c, a)
      faces.push({
        id: faces.length,
        a,
        ab,
        ac,
        normal: normalize3D(cross3D(ab, ac)),
        min: bounds([a, b, c], Math.min, Infinity),
        max: bounds([a, b, c], Math.max, -Infinity),
      })
    }
  const root = split(faces)
  // Temporary vectors stay inside this synchronous cast and never escape in a hit.
  const p = { x: 0, y: 0, z: 0 },
    q = { ...p },
    delta = { ...p }
  return function cast(origin: Vector3D, direction: Vector3D, limit = Infinity) {
    let distance = limit
    let hit: Face | undefined
    let near: number, far: number
    function intersects(low: number, high: number, step: number) {
      if (step === 0) return low <= 0 && high >= 0
      near = Math.max(near, (step > 0 ? low : high) / step)
      far = Math.min(far, (step > 0 ? high : low) / step)
      return near <= far
    }
    function visit(branch: Branch) {
      near = 0
      far = distance
      if (
        !intersects(branch.min.x - origin.x, branch.max.x - origin.x, direction.x) ||
        !intersects(branch.min.y - origin.y, branch.max.y - origin.y, direction.y) ||
        !intersects(branch.min.z - origin.z, branch.max.z - origin.z, direction.z)
      )
        return
      if (!('faces' in branch)) {
        visit(branch.left)
        visit(branch.right)
        return
      }
      for (const face of branch.faces) {
        cross3D(direction, face.ac, p)
        const det = dot3D(face.ab, p)
        if (Math.abs(det) < 1e-12) continue
        subtract3D(origin, face.a, delta)
        const u = dot3D(delta, p) / det
        if (u < -1e-10 || u > 1 + 1e-10) continue
        cross3D(delta, face.ab, q)
        const v = dot3D(direction, q) / det
        if (v < -1e-10 || u + v > 1 + 1e-10) continue
        const depth = dot3D(face.ac, q) / det
        if (depth > 1e-6 && (depth < distance || (depth === distance && hit && face.id < hit.id))) {
          distance = depth
          hit = face
        }
      }
    }
    visit(root)
    if (!hit) return
    const normal = dot3D(hit.normal, direction) > 0 ? along({ x: 0, y: 0, z: 0 }, hit.normal, -1) : hit.normal
    return { normal, position3D: along(origin, direction, distance), distance }
  }
}
