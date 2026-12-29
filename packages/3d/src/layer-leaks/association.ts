import { project, roundPixel, type Surface, type View } from '../check-poses/views.ts'
import { tolerance } from './report.ts'
import { dot, cross, subtract3D } from '@automataframework/core'

type Bound = Surface & {
  first: number
  skin: { joints: number[]; weights: number[] } | undefined
}

// A single-joint test can sweep an uncovered hand through another garment.
// Remember which faces were under that garment before the joint moved. Both
// a mesh pixel and the splats sampled from its triangle use this association.
export function association(surfaces: Bound[], count: number, triangles?: Int32Array) {
  const parts = new Int32Array(count).fill(-1)
  const rest = surfaces.map(({ positions, first, indices }, part) => {
    parts.fill(part, first, first + indices.length / 3)
    return positions.slice()
  })
  const views: { frame: View; depths: Float64Array[]; faces: Uint32Array[] }[] = []
  function geometry(face: number) {
    const part = parts[face]!
    const surface = surfaces[part]!
    const start = (face - surface.first) * 3
    const points = rest[part]!
    const weights = new Map<number, number>()
    function corner(k: number) {
      const vertex = surface.indices[start + k]!
      const skin = surface.skin!
      for (let i = vertex * 4; i < vertex * 4 + 4; i++) {
        const joint = skin.joints[i]!
        weights.set(joint, (weights.get(joint) ?? 0) + skin.weights[i]!)
      }
      return { x: points[vertex * 3]!, y: points[vertex * 3 + 1]!, z: points[vertex * 3 + 2]! }
    }
    const a = corner(0),
      b = corner(1),
      c = corner(2)
    const n = cross(subtract3D(b, a), subtract3D(c, a))
    const length = Math.sqrt(dot(n, n)) || 1
    const normal = { x: n.x / length, y: n.y / length, z: n.z / length }
    let primary = -1,
      best = 0
    for (const [joint, value] of weights)
      if (value > best) {
        primary = joint
        best = value
      }
    return {
      normal,
      primary,
      min: [Math.min(a.x, b.x, c.x), Math.min(a.y, b.y, c.y), Math.min(a.z, b.z, c.z)],
      max: [Math.max(a.x, b.x, c.x), Math.max(a.y, b.y, c.y), Math.max(a.z, b.z, c.z)],
    }
  }
  const cache: ReturnType<typeof geometry>[] = []
  const info = (face: number) => (cache[face] ??= geometry(face))
  function near(first: number, second: number) {
    const a = info(first),
      b = info(second)
    let squared = 0
    for (let i = 0; i < 3; i++) squared += Math.max(0, a.min[i]! - b.max[i]!, b.min[i]! - a.max[i]!) ** 2
    return squared <= tolerance * tolerance
  }
  const contacts = new Map<number, number[]>()
  function enclosed(outer: number, face: number) {
    const key = face * surfaces.length + outer
    const cached = contacts.get(key)
    if (cached) return cached
    const matches: number[] = []
    const part = parts[face]!
    const surface = surfaces[part]!
    const start = (face - surface.first) * 3
    const points = rest[part]!
    for (let k = start; k < start + 3; k++) {
      const vertex = surface.indices[k]!
      for (const { frame, depths, faces } of views) {
        if (dot(info(face).normal, frame.front) <= 0.35) continue
        const x = roundPixel(project(points, 3 * vertex, frame.right) * frame.scale + frame.offsetX)
        const y = roundPixel(project(points, 3 * vertex, frame.up) * frame.scale + frame.offsetY)
        const pixel = y * frame.width + x
        const gap = depths[outer]![pixel]! - project(points, 3 * vertex, frame.front)
        const local = faces[outer]![pixel]!
        if (Math.abs(gap) <= tolerance && dot(info(face).normal, info(local).normal) > 0.2) matches.push(local)
      }
    }
    contacts.set(key, matches)
    return matches
  }
  function close(first: number, second: number) {
    const part = parts[first]!,
      other = parts[second]!
    const a = surfaces[part]!,
      b = surfaces[other]!
    const left = rest[part]!,
      right = rest[other]!
    for (let i = 0; i < 3; i++) {
      const x = 3 * a.indices[(first - a.first) * 3 + i]!
      for (let j = 0; j < 3; j++) {
        const y = 3 * b.indices[(second - b.first) * 3 + j]!
        if (
          (left[x]! - right[y]!) ** 2 + (left[x + 1]! - right[y + 1]!) ** 2 + (left[x + 2]! - right[y + 2]!) ** 2 <=
          (2 * tolerance) ** 2
        )
          return true
      }
    }
    return false
  }
  return {
    record(frame: View, depths: Float64Array[], faces: Uint32Array[]) {
      if (frame.front.x && frame.front.z) return
      views.push({ frame, depths: depths.map((row) => row.slice()), faces: faces.map((row) => row.slice()) })
    },
    associated(outer: number, outerFace: number, innerFace: number, splat?: number) {
      const face = splat === undefined ? innerFace : (triangles?.[splat] ?? -1)
      if (!surfaces[parts[face]!]?.skin || !surfaces[parts[outerFace]!]?.skin) return true
      return (
        near(face, outerFace) &&
        dot(info(face).normal, info(outerFace).normal) > 0.2 &&
        enclosed(outer, face).some(
          (local) =>
            local === outerFace || (info(local).primary === info(outerFace).primary && close(local, outerFace)),
        )
      )
    },
  }
}
