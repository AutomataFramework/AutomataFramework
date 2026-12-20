import { clamp, normalize3D, type Vector3D } from '@automataframework/core'
import { transform3D, type Matrix4 } from '../maths/matrix.ts'

export type Rail3D = { points3D: readonly Vector3D[]; forward3D?: Vector3D; up3D?: Vector3D }

export function worldRail3D(points3D: Vector3D[], world: Matrix4): Rail3D {
  return {
    points3D: points3D.map((point) => {
      const { x, y, z } = transform3D(world, point)
      return { x, y, z }
    }),
    forward3D: normalize3D({ x: -world[8]!, y: -world[9]!, z: -world[10]! }),
    up3D: normalize3D({ x: world[4]!, y: world[5]!, z: world[6]! }),
  }
}

export function railPoint3D({ points3D }: Rail3D, along: number): Vector3D {
  const last = points3D.length - 1
  const place = clamp(along, 0, last)
  const index = Math.floor(place)
  const fraction = place - index
  const start = points3D[index]!
  if (!fraction) return { ...start }
  const before = points3D[index - 1] ?? start
  const end = points3D[index + 1]!
  const after = points3D[index + 2] ?? end
  function component(axis: keyof Vector3D) {
    const a = before[axis],
      b = start[axis],
      c = end[axis],
      d = after[axis]
    return b + 0.5 * fraction * (c - a + fraction * (2 * a - 5 * b + 4 * c - d + fraction * (3 * (b - c) + d - a)))
  }
  return { x: component('x'), y: component('y'), z: component('z') }
}

export function nearestOnRail3D(rail: Rail3D, position3D: Vector3D): number {
  let best = Infinity
  let along = 0
  let start = rail.points3D[0]!
  for (let piece = 0; piece < (rail.points3D.length - 1) * 16; piece++) {
    const end = railPoint3D(rail, (piece + 1) / 16)
    const x = end.x - start.x,
      z = end.z - start.z
    const lengthSquared = x * x + z * z
    const across = position3D.x - start.x,
      depth = position3D.z - start.z
    const share = lengthSquared ? clamp((across * x + depth * z) / lengthSquared, 0, 1) : 0
    const dx = across - share * x,
      dz = depth - share * z
    const distance = dx * dx + dz * dz
    if (distance < best) {
      best = distance
      along = (piece + share) / 16
    }
    start = end
  }
  return along
}
