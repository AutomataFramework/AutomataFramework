import type { Vector3D } from '@automataframework/core'
import { roomMesh } from './room.ts'

export function bulb(centre: Vector3D) {
  const mesh = roomMesh('glow', 2000, 40 * 24 * 6)
  let i = 0
  for (let column = 0; column < 40; column++)
    for (let row = 0; row < 24; row++) {
      for (const corner of [0, 2, 1, 1, 2, 3]) {
        const u = (column + (corner & 1)) / 40,
          v = (row + (corner >> 1)) / 24
        const a = u * 2 * Math.PI,
          b = (v - 0.5) * Math.PI
        const x = Math.cos(a) * Math.cos(b),
          y = Math.sin(b),
          z = Math.sin(a) * Math.cos(b)
        mesh.normals.set([x, y, z], i * 3)
        mesh.tangents.set([-Math.sin(a), 0, Math.cos(a)], i * 3)
        mesh.positions.set([centre.x + 0.09 * x, centre.y + 0.09 * y, centre.z + 0.09 * z], i * 3)
        mesh.uv.set([u, v], i * 2)
        i++
      }
    }
  return mesh
}

export function block(centre: Vector3D) {
  const mesh = roomMesh('slate', 2002, 36)
  mesh.probePivot3D = centre
  const axes = [centre.x, centre.y, centre.z]
  let i = 0
  for (let face = 0; face < 3; face++)
    for (const sign of [-1, 1]) {
      const across = (face + 1) % 3
      for (const corner of [0, 1, 2, 2, 1, 3]) {
        const u = (corner & 1) - 0.5,
          v = (corner >> 1) - 0.5
        for (const [axis, c] of axes.entries())
          mesh.positions[3 * i + axis] = c + 0.8 * (axis === face ? sign * 0.5 : axis === across ? sign * u : v)
        mesh.normals[3 * i + face] = sign
        mesh.tangents[3 * i + across] = sign
        mesh.uv.set([0.5 + u * 0.8, 0.5 + v * 0.8], 2 * i++)
      }
    }
  return mesh
}
