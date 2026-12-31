import { clamp } from '@automataframework/core'
import type { Solid } from './town.ts'

/** A block on the ground plan, as its middle and half its width and depth. */
export type Block = { x: number; z: number; wide: number; deep: number; tall: number; wall: boolean }
const kerb = 0.15
/** The garage is open, so its three inner walls stand in for the whole building. */
const garageWalls: Block[] = [
  { x: 36, z: -12.6, wide: 5, deep: 1.4, tall: 8, wall: true },
  { x: 36, z: -4.4, wide: 5, deep: 1.4, tall: 8, wall: true },
  { x: 39.2, z: -8.5, wide: 1.8, deep: 5.5, tall: 8, wall: true },
]
const ends: Block[] = [-49, 49].map((x) => ({ x, z: 20, wide: 0.6, deep: 12, tall: 3, wall: false }))

export function blocksOf(solids: readonly Solid[]): Block[] {
  const standing = solids
    .filter(
      ({ centre3D, size3D }) => centre3D.y + size3D.y / 2 > 0.45 && centre3D.y - size3D.y / 2 < 1.4 && size3D.y < 40,
    )
    .map(({ centre3D, size3D, layer }) => ({
      x: centre3D.x,
      z: centre3D.z,
      wide: Math.max(size3D.x / 2, 0.1),
      deep: Math.max(size3D.z / 2, 0.1),
      tall: centre3D.y + size3D.y / 2,
      wall: layer === 'world',
    }))
  return [...standing, ...garageWalls, ...ends]
}

const slabs = [
  [-20, 20, -13, 13],
  [-31, -28, -24, 13],
  [28, 31, -24, 13],
  [-31, 31, -24, -21],
  [-75, -28, 10, 13],
  [28, 75, 10, 13],
  [-75, 75, 21, 30],
] as const
/** The height of the paving. Kerbs are a short ramp, so that wheels climb them. */
export function groundAt(x: number, z: number) {
  let height = 0
  for (const [left, right, back, front] of slabs) {
    const inside = Math.min(x - left, right - x, z - back, front - z)
    // The way into the garage crosses the pavement at the level of the road.
    if (inside > -0.18) height = Math.max(height, kerb * clamp((inside + 0.18) / 0.18, 0, 1))
  }
  return height
}
export type Push = { x: number; z: number; depth: number; block: Block }
/** How far a circle must move to leave a block, or nothing where they do not touch. */
export function pushOut(x: number, z: number, radius: number, block: Block): Push | null {
  const across = x - block.x,
    along = z - block.z
  const nearX = clamp(across, -block.wide, block.wide),
    nearZ = clamp(along, -block.deep, block.deep)
  const gapX = across - nearX,
    gapZ = along - nearZ
  const far = Math.sqrt(gapX * gapX + gapZ * gapZ)
  if (far >= radius) return null
  if (far > 1e-6) return { x: gapX / far, z: gapZ / far, depth: radius - far, block }
  const left = block.wide - Math.abs(across),
    front = block.deep - Math.abs(along)
  return left < front
    ? { x: Math.sign(across) || 1, z: 0, depth: left + radius, block }
    : { x: 0, z: Math.sign(along) || 1, depth: front + radius, block }
}
/** The share of a line that is clear before it meets a block, with some room to spare. */
export function clearShare(
  blocks: readonly Block[],
  from: { x: number; z: number },
  to: { x: number; z: number },
  room: number,
  walls = true,
) {
  const alongX = to.x - from.x,
    alongZ = to.z - from.z
  let nearest = 1
  for (const block of blocks) {
    if (walls && !block.wall) continue
    let enter = 0,
      leave = 1
    for (const [start, way, middle, half] of [
      [from.x, alongX, block.x, block.wide + room],
      [from.z, alongZ, block.z, block.deep + room],
    ] as const) {
      if (Math.abs(way) < 1e-9) {
        if (Math.abs(start - middle) > half) enter = 2
        continue
      }
      const one = (middle - half - start) / way,
        two = (middle + half - start) / way
      enter = Math.max(enter, Math.min(one, two))
      leave = Math.min(leave, Math.max(one, two))
    }
    if (enter < leave && enter < nearest) nearest = enter
  }
  return nearest
}
