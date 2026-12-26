import { creaseMinimum, creaseMaximum, sceneOffset } from '../../shaders/modern/forward/layout.ts'
import type { BuiltMesh3D } from '../../index.ts'

type Face = Pick<BuiltMesh3D, 'positions' | 'normals' | 'uv' | 'lightmapRegion'>
type Edge = { face: Face; start: number; end: number }

// The shell builder splits walls and floors at every opening. Index the actual
// triangle edges once per scene, including segments on either side of a portal.
export function shellCorners(meshes: readonly Face[]) {
  const neighbours = new Map<string, Edge[]>()
  for (const face of meshes) {
    if (!face.lightmapRegion) continue
    const keys = Array.from({ length: face.positions.length / 3 }, (_, i) =>
      face.positions.subarray(3 * i, 3 * i + 3).join(','),
    )
    for (const [start, a] of keys.entries()) {
      const end = start % 3 === 2 ? start - 2 : start + 1
      const b = keys[end]!
      const key = a < b ? a + '|' + b : b + '|' + a
      const list = neighbours.get(key) ?? []
      list.push({ face, start, end })
      neighbours.set(key, list)
    }
  }
  const corners = new Map<Face, Edge[]>()
  for (const edges of neighbours.values()) {
    if (edges.length < 2) continue
    for (const edge of edges) {
      // A coplanar continuation takes precedence over an intersecting wall
      // (which can fade when the camera crosses the adjoining sector).
      const { face, start } = edge
      const normal = face.normals.subarray(3 * start, 3 * start + 3)
      if (
        edges.some(
          (other) =>
            other !== edge &&
            Math.abs(normal.reduce((sum, n, i) => sum + n * other.face.normals[3 * other.start + i]!, 0)) > 0.999,
        )
      )
        continue
      const list = corners.get(face) ?? []
      list.push(edge)
      corners.set(face, list)
    }
  }
  return (face: Face, data: Float32Array) => {
    data[sceneOffset.hasLightmapRegion] = Number(!!face.lightmapRegion)
    if (!face.lightmapRegion) return
    const { uv } = face
    for (const axis of [0, 1]) {
      const along = 1 - axis
      let low = Infinity,
        high = -Infinity,
        first = Infinity,
        last = -Infinity
      for (let i = 0; i < uv.length; i += 2) {
        low = Math.min(low, uv[i + axis]!)
        high = Math.max(high, uv[i + axis]!)
        first = Math.min(first, uv[i + along]!)
        last = Math.max(last, uv[i + along]!)
      }
      // Only seal a complete straight side. Never extrapolate a partial
      // crease through an opening or across a concave floor.
      const covered = (side: number) => {
        let length = 0
        for (const { start, end } of corners.get(face) ?? []) {
          if (uv[2 * start + axis] === side && uv[2 * end + axis] === side)
            length += Math.abs(uv[2 * start + along]! - uv[2 * end + along]!)
        }
        return length > 0 && Math.abs(length - (last - first)) < 0.0001
      }
      data[creaseMinimum.x + axis] = covered(low) ? low : low - 1
      data[creaseMaximum.x + axis] = covered(high) ? high : high + 1
    }
  }
}
