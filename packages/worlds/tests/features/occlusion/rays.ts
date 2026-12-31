import { cross, dot, seededRandom, subtract3D, type Vector3D } from '@automataframework/core'
import { createSectorOcclusionIndex, readBuiltWorld } from '@automataframework/worlds'
import type { rooms } from './rooms.ts'

type World = ReturnType<typeof rooms>
type Triangle = [Vector3D, Vector3D, Vector3D]
function hits(start: Vector3D, direction: Vector3D, [a, b, c]: Triangle) {
  const edge = subtract3D(b, a)
  const other = subtract3D(c, a)
  const normal = cross(direction, other)
  const determinant = dot(edge, normal)
  if (!determinant) return false
  const offset = subtract3D(start, a)
  const u = dot(offset, normal) / determinant
  if (u < 0 || u > 1) return false
  const perpendicular = cross(offset, edge)
  const v = dot(direction, perpendicular) / determinant
  const t = dot(other, perpendicular) / determinant
  return v >= 0 && u + v <= 1 && t > 0 && t < 1
}

function mesh(world: World) {
  const faces: Triangle[] = []
  for (const sector of world.sectors) {
    for (const triangle of sector.triangles) {
      for (const side of ['floor', 'ceiling'] as const) {
        if (side === 'ceiling' && !sector.surfaces.ceiling) continue
        faces.push(triangle.map(({ point2D: [x, z], ...corner }) => ({ x, y: corner[side], z })) as Triangle)
      }
    }
  }
  for (const wall of world.walls) {
    for (const {
      a2D: [x, z],
      b2D: [u, v],
      bottomA,
      bottomB,
      topA,
      topB,
    } of wall.spans) {
      const a = { x, y: bottomA, z },
        b = { x: u, y: bottomB, z: v }
      const c = { x, y: topA, z },
        d = { x: u, y: topB, z: v }
      faces.push([a, b, c], [c, b, d])
    }
  }
  return faces
}

function solid(left: number, right: number, bottom: number, z: number) {
  const corners = [left, right].flatMap((x) =>
    [bottom, bottom + 2].flatMap((y) => [
      { x, y, z: z - 0.02 },
      { x, y, z: z + 0.02 },
    ]),
  )
  const faces: Triangle[] = []
  for (const [a, b, c, d] of [
    [0, 1, 3, 2],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 3, 7, 6],
    [0, 2, 6, 4],
    [1, 3, 7, 5],
  ] as const)
    faces.push([corners[a]!, corners[b]!, corners[c]!], [corners[a]!, corners[c]!, corners[d]!])
  return faces
}

export function decode(world: World) {
  return readBuiltWorld(world, { revision: world.revision, bodies: [] })
}

export function answers(world: World) {
  const index = createSectorOcclusionIndex(decode(world).sceneFile)
  const random = seededRandom(1707)
  const faces = mesh(world)
  const door = solid(1, 3, 0, 6)
  const panel = solid(1, 4, 0.5, 10)
  const point = () => ({ x: random() * 8, y: random() * 4.5 - 0.25, z: random() * 14 })
  const counts = []
  for (let pair = 0; pair < 10000; pair++) {
    const open = Boolean(pair & 1),
      broken = Boolean(pair & 2)
    index.setBox('door', open)
    index.setBox('panel', broken)
    const start = point(),
      end = point()
    const direction = subtract3D(end, start)
    const intersects = (triangle: Triangle) => hits(start, direction, triangle)
    const blocked = faces.some(intersects) || (!open && door.some(intersects)) || (!broken && panel.some(intersects))
    const visible = index.visible(start, end)
    const count = index.wallsBetween(end, start)
    if (blocked === visible || visible !== (count === 0))
      throw Error(JSON.stringify({ pair, start, end, blocked, count }))
    counts.push(count)
  }
  return counts
}
