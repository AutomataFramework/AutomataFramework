import { cross, normalize3D, subtract3D } from '@automataframework/core'
import type { Water } from '@automataframework/3d/modern'
import { roomMesh } from '../../shared/src/room.ts'

// The sloping lip meets the water at its bounds. The scene floor closes the bottom.
export function basin({ bounds: [left, back, right, front], height }: Water, owner: number) {
  function ring(offset: number, y: number) {
    return [0, 1, 2, 3].map((index) => ({
      x: index === 0 || index === 3 ? left - offset : right + offset,
      y,
      z: index < 2 ? back - offset : front + offset,
    }))
  }
  const rings = [
    ring(-0.24, 0),
    ring(0.096, height + 0.08),
    ring(0.12, height + 0.1),
    ring(0.25, height + 0.1),
    ring(0.27, height + 0.08),
    ring(0.27, 0),
  ]
  const mesh = roomMesh('stone', owner, 4 * 6 * (rings.length - 1))
  mesh.sky.fill(255)
  let vertex = 0
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1]![i]!,
        b = rings[j - 1]![next]!,
        c = rings[j]![next]!,
        d = rings[j]![i]!
      const tangent = normalize3D(subtract3D(b, a))
      const normal = normalize3D(cross(tangent, subtract3D(d, a)))
      for (const p of [a, b, c, a, c, d]) {
        mesh.positions.set([p.x, p.y, p.z], vertex * 3)
        mesh.normals.set([normal.x, normal.y, normal.z], vertex * 3)
        mesh.tangents.set([tangent.x, tangent.y, tangent.z], vertex * 3)
        mesh.uv.set([p.x, p.z], vertex * 2)
        vertex++
      }
    }
  }
  return mesh
}
