import { cross3D, dot3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { Mesh3D } from '@automataframework/3d/scene'

export function cameraLayer(kind: string, size: number[], camera?: string) {
  if (camera === 'props' || camera === 'world') return camera
  if (camera !== undefined || kind === 'structure' || size.every((n) => n > 3))
    throw Error('State --camera world or --camera props for this model.')
  return kind === 'soft' || kind === 'foliage' ? null : 'props'
}
type Face = [number, number, number]
function hull(points: Vector3D[]) {
  const origin = points[0]!
  const edge = subtract3D(points[1]!, origin)
  const third = points.findIndex((p) => {
    const normal = cross3D(edge, subtract3D(p, origin))
    return dot3D(normal, normal) > 1e-16
  })
  if (third < 0) return
  let faces: Face[] = [
    [0, 1, third],
    [0, third, 1],
  ]
  function distance([a, b, c]: Face, p: Vector3D) {
    const base = points[a]!
    return dot3D(subtract3D(p, base), cross3D(subtract3D(points[b]!, base), subtract3D(points[c]!, base)))
  }
  // Seed a volume before adding points coplanar with the first triangle.
  const fourth = points.findIndex((point) => Math.abs(distance(faces[0]!, point)) > 1e-12)
  if (fourth < 0) return
  for (const index of [fourth, ...points.keys()]) {
    const point = points[index]!
    if (faces.length > 256) return
    const rim = new Map<string, Face>()
    faces = faces.filter((face) => {
      if (distance(face, point) <= 1e-12) return true
      for (let i = 0; i < 3; i++) {
        const a = face[i]!,
          b = face[(i + 1) % 3]!
        if (!rim.delete(b + ',' + a)) rim.set(a + ',' + b, [a, b, index])
      }
      return false
    })
    faces.push(...rim.values())
  }
  const volume = faces.reduce((sum, face) => sum - distance(face, origin) / 6, 0)
  if (volume <= 0 || faces.some((face) => points.some((point) => distance(face, point) > 1e-12))) return
  return { volume, vertices: [...new Set(faces.flat())].map((i) => points[i]!) }
}
function unique(meshes: Mesh3D[]) {
  const points = new Map<string, Vector3D>()
  for (const { positions } of meshes)
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i]!,
        y = positions[i + 1]!,
        z = positions[i + 2]!
      if (!Number.isFinite(x + y + z)) throw Error('Use finite model coordinates.')
      points.set(x + ',' + y + ',' + z, { x, y, z })
    }
  return [...points.values()]
}
function box(points: Vector3D[], angle: number) {
  const sine = Math.sin(angle),
    cosine = Math.cos(angle)
  let left = Infinity,
    right = -Infinity,
    front = Infinity,
    back = -Infinity,
    bottom = Infinity,
    top = -Infinity
  for (const { x, y, z } of points) {
    const u = x * cosine + z * sine,
      v = z * cosine - x * sine
    left = Math.min(left, u)
    right = Math.max(right, u)
    front = Math.min(front, v)
    back = Math.max(back, v)
    bottom = Math.min(bottom, y)
    top = Math.max(top, y)
  }
  const height = top - bottom
  const x = (right + left) / 2,
    z = (back + front) / 2
  return {
    kind: 'box',
    angle,
    size: [right - left, height, back - front],
    center: [x * cosine - z * sine, bottom + height / 2, z * cosine + x * sine],
    volume: (right - left) * height * (back - front),
  }
}
export function fitCollision(meshes: Mesh3D[]) {
  const points = unique(meshes)
  const bounds = box(points, 0)
  let best = bounds
  for (let i = 1; i < 90; i++) {
    const candidate = box(points, (i * Math.PI) / 180)
    if (candidate.volume < best.volume) best = candidate
  }
  // Refine the winning orientation for thin or long pieces.
  for (let step = Math.PI / 360; step > 1e-9; step /= 2) {
    const angle = best.angle
    for (const turn of [angle - step, angle + step]) {
      const candidate = box(points, turn)
      if (candidate.volume < best.volume) best = candidate
    }
  }
  let collision: object = best,
    volume = best.volume
  const half = bounds.size[1]! / 2
  const centre = bounds.center[1]!
  for (let i = 0; i <= 32; i++) {
    const segment = (half * i) / 32
    let squared = 0
    for (const { x, y, z } of points) {
      const dy = Math.max(0, Math.abs(y - centre) - segment)
      squared = Math.max(squared, x * x + z * z + dy * dy)
    }
    const radius = Math.sqrt(squared)
    const cost = Math.PI * squared * (2 * segment + (4 * radius) / 3)
    if (cost < volume) {
      volume = cost
      collision = { kind: 'capsule', radius, segment, center: [0, centre, 0], volume }
    }
  }
  function consider(groups: Vector3D[][]) {
    const shapes = groups.map(hull)
    const cost = shapes.reduce((sum, shape) => sum + (shape?.volume ?? Infinity), 0)
    if (cost < volume * (1 - 1e-7)) {
      volume = cost
      collision = { kind: 'hulls', hulls: shapes.map((shape) => shape!.vertices), volume }
    }
  }
  if (points.length >= 4) consider([points])
  if (meshes.length > 1 && meshes.length <= 8) {
    const groups = meshes.map((mesh) => unique([mesh]))
    if (groups.every((group) => group.length >= 4)) consider(groups)
  }
  return { size: bounds.size, collision }
}
