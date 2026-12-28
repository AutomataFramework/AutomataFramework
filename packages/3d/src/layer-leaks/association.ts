import { project, roundPixel, type Surface, type View } from '../check-poses/views.ts'
import { tolerance } from './report.ts'
import type { Rig } from '../rig/rig.ts'

type Bound = Surface & {
  first: number
  skin: { joints: number[]; weights: number[] } | undefined
}

// A single-joint test can sweep an uncovered hand through another garment.
// Remember which faces were under that garment before the joint moved. Both
// a mesh pixel and the splats sampled from its triangle use this association.
export function association(surfaces: Bound[], rig: Rig, order: number[], count: number, triangles?: Int32Array) {
  const parts = new Int32Array(count).fill(-1)
  const rest = surfaces.map(({ positions, first, indices }, part) => {
    parts.fill(part, first, first + indices.length / 3)
    return positions.slice()
  })
  const views: { frame: View; depths: Float64Array[]; faces: Uint32Array[] }[] = []
  const joints: number[][] = []
  function active(face: number) {
    if (joints[face]) return joints[face]!
    const surface = surfaces[parts[face]!]!
    const start = (face - surface.first) * 3
    const result: number[] = []
    const skin = surface.skin!
    for (let k = start; k < start + 3; k++) {
      const offset = surface.indices[k]! * 4
      for (let i = offset; i < offset + 4; i++)
        if (skin.weights[i]! >= 0.05 && !result.includes(skin.joints[i]!)) result.push(skin.joints[i]!)
    }
    return (joints[face] = result)
  }
  function shared(first: number, second: number) {
    const other = active(second)
    return active(first).some((joint) => other.includes(joint))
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
        const x = roundPixel(project(points, 3 * vertex, frame.right) * frame.scale + frame.offsetX)
        const y = roundPixel(project(points, 3 * vertex, frame.up) * frame.scale + frame.offsetY)
        const pixel = y * frame.width + x
        const gap = depths[outer]![pixel]! - project(points, 3 * vertex, frame.front)
        if (Math.abs(gap) <= tolerance) matches.push(faces[outer]![pixel]!)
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
    forPose(joint: number) {
      if (joint < 0) return
      const moves = order.map((index) => {
        for (let i = index; i >= 0; i = rig.joints[i]!.parent) if (i === joint) return true
        return false
      })
      const moving = (face: number) => active(face).some((index) => moves[index])
      return (outer: number, outerFace: number, innerFace: number, splat?: number) => {
        const face = splat === undefined ? innerFace : (triangles?.[splat] ?? -1)
        if (!surfaces[parts[face]!]?.skin || !surfaces[parts[outerFace]!]?.skin) return true
        if (shared(face, outerFace) || moving(face) === moving(outerFace)) return true
        return enclosed(outer, face).some(
          (local) => local === outerFace || (shared(local, outerFace) && close(local, outerFace)),
        )
      }
    },
  }
}
