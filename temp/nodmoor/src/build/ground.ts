// Turns the tiles of a place into blocks of ground with cut corners and dark creases.
import type { Vector3D } from '@automataframework/core'
import { type Place, chance, tileAt, waterLine } from '../place.ts'
import type { Shape } from './shape.ts'

type Lit = Shape[number] & { sky: number }
/** Triangles by the name of their picture. */
export type Pile = Map<string, Lit[]>
export function pileUp(pile: Pile, name: string, shape: readonly (Shape[number] & { sky?: number })[], sky = 0.8) {
  const old = pile.get(name) ?? []
  if (!old.length) pile.set(name, old)
  for (const one of shape) old.push({ ...one, sky: one.sky ?? sky })
}
const at = (x: number, y: number, z: number): Vector3D => ({ x, y, z })

/** The four tiles that meet at a corner. */
const round = [
  [-1, -1],
  [0, -1],
  [-1, 0],
  [0, 0],
] as const

/** Where the corner of a tile really stands. A corner that sticks out is cut back, so that no shore is a staircase. */
function corner(place: Place, x: number, z: number, level: number) {
  let [dx, dz, raised] = [0, 0, 0]
  for (const [ox, oz] of round) {
    if (tileAt(place, x + ox + 0.5, z + oz + 0.5).high < level - 0.01) continue
    raised += 1
    dx += ox + 0.5
    dz += oz + 0.5
  }
  const pull = raised === 1 ? 0.56 : raised === 3 ? 0.36 : raised === 2 ? 0.12 : 0
  const w = place.wide
  const [cx, cz] = [((x % w) + w) % w, ((z % w) + w) % w]
  if (place.side !== 'bank') return { x, z }
  const loose = raised === 4 ? 0 : 0.2
  return {
    x: x + dx * pull + (chance(cx, cz, 81) - 0.5) * loose,
    z: z + dz * pull + (chance(cx, cz, 82) - 0.5) * loose,
  }
}

/** Builds the ground of the tiles from `fromX`, `fromZ` on, `span` each way. Tiles past the edge come round again. */
export function groundOf(place: Place, fromX: number, fromZ: number, span: number): Pile {
  const pile: Pile = new Map()
  for (let z = fromZ; z < fromZ + span; z += 1)
    for (let x = fromX; x < fromX + span; x += 1) {
      const tile = tileAt(place, x + 0.5, z + 0.5)
      if (tile.gone) continue
      if (tile.water) {
        const flat = [
          at(x, waterLine, z + 1),
          at(x + 1, waterLine, z + 1),
          at(x + 1, waterLine, z),
          at(x, waterLine, z),
        ]
        pileUp(
          pile,
          'decal-water',
          [0, 1, 2, 0, 2, 3].map((index) => ({
            point: flat[index]!,
            normal: at(0, 1, 0),
            uv: [flat[index]!.x / 4, flat[index]!.z / 4] as const,
          })),
        )
        continue
      }
      const level = tile.high
      const corners = [
        [x, z + 1],
        [x + 1, z + 1],
        [x + 1, z],
        [x, z],
      ] as const
      const tops = corners.map(([cx, cz]) => {
        const { x: px, z: pz } = corner(place, cx, cz, level)
        const over = round.filter(([ox, oz]) => tileAt(place, cx + ox + 0.5, cz + oz + 0.5).high > level + 0.01).length
        return {
          point: at(px, level, pz),
          normal: at(0, 1, 0),
          uv: [px / place.wide, pz / place.wide] as const,
          sky: 1 - over * 0.24,
        }
      })
      const top = place.id + '-ground'
      const quad = [0, 1, 2, 0, 2, 3]
      pileUp(
        pile,
        top,
        quad.map((index) => tops[index]!),
      )
      // A raised tile is cut back at its corners, so the ground it stands on goes on underneath.
      if (level > 0 && place.side === 'bank')
        pileUp(
          pile,
          top,
          quad.map((index) => {
            const [px, pz] = corners[index]!
            return {
              point: at(px, level - 0.5, pz),
              normal: at(0, 1, 0),
              uv: [px / place.wide, pz / place.wide] as const,
              sky: 0.5,
            }
          }),
        )
      for (const [side, [dx, dz]] of (
        [
          [0, 1],
          [1, 0],
          [0, -1],
          [-1, 0],
        ] as const
      ).entries()) {
        const beside = tileAt(place, x + dx + 0.5, z + dz + 0.5)
        if (!beside.gone && beside.high >= level) continue
        const [a, b] = [tops[side]!, tops[(side + 1) % 4]!]
        // Under the water the wall goes on as far as it stands above it. That is its reflection.
        const low = beside.gone ? level - 0.55 : beside.water ? waterLine * 2 - level - 0.7 : beside.high
        const [ex, ez] = [b.point.x - a.point.x, b.point.z - a.point.z]
        const long = Math.hypot(ex, ez) || 1
        const normal = at(-ez / long, 0, ex / long)
        const along = [a.point.x + a.point.z, a.point.x + a.point.z + long]
        const wall = [
          { point: at(a.point.x, low, a.point.z), u: along[0]!, sky: 0.35 },
          { point: at(b.point.x, low, b.point.z), u: along[1]!, sky: 0.35 },
          { ...b, u: along[1]!, sky: 0.85 },
          { ...a, u: along[0]!, sky: 0.85 },
        ].map(({ point, u, sky }) => ({ point, normal, uv: [u / 4, point.y / 4] as const, sky }))
        pileUp(
          pile,
          place.side,
          [0, 1, 2, 0, 2, 3].map((index) => wall[index]!),
        )
      }
    }
  return pile
}
