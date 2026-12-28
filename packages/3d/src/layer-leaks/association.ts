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
  const owners = new Uint32Array(order.length)
  const parts = new Int32Array(count).fill(-1)
  const rest = surfaces.map(({ positions, layer, skin, first, indices }, part) => {
    parts.fill(part, first, first + indices.length / 3)
    if (skin)
      for (let i = 0; i < skin.weights.length; i++) {
        if (skin.weights[i]) owners[skin.joints[i]!]! |= 1 << layer
      }
    return positions.slice()
  })
  const views: { frame: View; depths: Float64Array[] }[] = []
  // Only resolve rest samples that can actually contribute a bent contact.
  const known = new Uint32Array(count),
    covered = new Uint32Array(count)
  function enclosed(outer: number, face: number, part: number) {
    const bit = 1 << outer
    if (known[face]! & bit) return !!(covered[face]! & bit)
    known[face]! |= bit
    const surface = surfaces[part]!
    const start = (face - surface.first) * 3
    const points = rest[part]!
    for (let k = start; k < start + 3; k++) {
      const vertex = surface.indices[k]!
      const { joints, weights } = surface.skin!
      for (let i = vertex * 4; i < vertex * 4 + 4; i++) {
        if (weights[i] && owners[joints[i]!]! & bit) return true
      }
      for (const { frame, depths } of views) {
        const x = roundPixel(project(points, 3 * vertex, frame.right) * frame.scale + frame.offsetX)
        const y = roundPixel(project(points, 3 * vertex, frame.up) * frame.scale + frame.offsetY)
        const gap = depths[outer]![y * frame.width + x]! - project(points, 3 * vertex, frame.front)
        if (Math.abs(gap) <= tolerance) return true
      }
    }
    return false
  }
  return {
    record(frame: View, depths: Float64Array[]) {
      if (frame.front.x && frame.front.z) return
      views.push({ frame, depths: depths.map((row) => row.slice()) })
    },
    forPose(joint: number) {
      if (joint < 0) return
      const moves = order.map((index) => {
        for (let i = index; i >= 0; i = rig.joints[i]!.parent) if (i === joint) return true
        return false
      })
      let moving = 0
      for (let i = 0; i < moves.length; i++) if (moves[i]) moving |= owners[i]!
      return (outer: number, face: number, splat?: number) => {
        if (splat !== undefined) face = triangles?.[splat] ?? -1
        if (face < 0 || face >= count || outer >= 32) return true
        const part = parts[face]!
        const surface = surfaces[part]
        if (!surface?.skin) return true
        const bit = 1 << outer
        if (enclosed(outer, face, part)) {
          covered[face]! |= bit
          return true
        }
        const start = (face - surface.first) * 3
        for (let k = start; k < start + 3; k++) {
          const vertex = surface.indices[k]!
          for (let i = 4 * vertex; i < 4 * vertex + 4; i++)
            if (surface.skin.weights[i] && moves[surface.skin.joints[i]!]) return !!(moving & bit)
        }
        return !(moving & bit)
      }
    },
  }
}
