import { add3D, subtract3D, type Vector3D } from '@automataframework/core'
import { scaled3D, type Particle3D } from '../xpbd/xpbd.ts'

// Root each chain at its nearest pin, then propagate the parent's lag to its children.
export function secondary3D(region: 'hair' | 'soft', points: Particle3D[], indices: number[], rest: Vector3D[]) {
  const ordered = indices.toSorted(
    (a, b) => Number(points[b]!.pinned) - Number(points[a]!.pinned) || rest[b]!.y - rest[a]!.y,
  )
  const links = ordered.map((index, i) => {
    const cost = (other: number) => {
      const { x, y, z } = subtract3D(rest[index]!, rest[other]!)
      return x * x + y * y + z * z
    }
    const parent = ordered
      .slice(0, i)
      .reduce((nearest, other) => (cost(other) < cost(nearest) ? other : nearest), ordered[0]!)
    return { index, parent }
  })
  return (targets: Vector3D[], wind: number, seconds: number) => {
    for (const { index, parent } of links) {
      const point = points[index]!
      if (point.pinned) continue
      const lag = subtract3D(points[parent]!.position, targets[parent]!)
      const goal = add3D(targets[index]!, scaled3D(lag, 0.45))
      const force = scaled3D(subtract3D(goal, point.position), region === 'hair' ? 260 : 480)
      force.x += wind * (region === 'hair' ? 1 : 0.25)
      const velocity = scaled3D(subtract3D(point.position, point.previous), 0.81)
      point.previous = point.position
      point.position = add3D(add3D(point.position, velocity), scaled3D(force, seconds * seconds))
    }
  }
}
