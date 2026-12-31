import { length2D } from '@automataframework/core'
import type { CompiledSectors } from '../plan-compile/compile.ts'

export type Mitres = { start?: number; end?: number }
type Segment = { id: string; x: number; z: number }

export function trimMitres(plan: CompiledSectors) {
  const walls = new Map(plan.walls.map((wall) => [wall.id, wall]))
  const cuts = new Map<string, Mitres>()
  const starts = new Map<string, Segment>()
  const ends = new Map<string, Segment>()
  for (const { id, kit, on } of plan.anatomy) {
    if (kit !== 'cornice' && kit !== 'skirting') continue
    const wall = walls.get(on.replace(/^edge:|^wall:/, '').replace('/', '-'))
    if (!wall) continue
    const { a2D, b2D, sector } = wall
    const segment = { id, x: b2D[0] - a2D[0], z: b2D[1] - a2D[1] }
    starts.set([kit, sector, ...a2D].join(':'), segment)
    ends.set([kit, sector, ...b2D].join(':'), segment)
  }
  for (const [corner, next] of starts) {
    const previous = ends.get(corner)
    if (!previous) continue
    const { x, z } = previous
    // The angle bisector moves each end along its wall by depth times tan(turn / 2).
    const lengthProduct = length2D({ x, y: z }) * length2D({ x: next.x, y: next.z })
    const inset = (x * next.z - z * next.x) / (lengthProduct + x * next.x + z * next.z)
    cuts.set(previous.id, { ...cuts.get(previous.id), end: inset })
    cuts.set(next.id, { ...cuts.get(next.id), start: inset })
  }
  return cuts
}
