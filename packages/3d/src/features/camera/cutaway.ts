import type { Level, SceneQuery } from '@automataframework/core'
import { isTight } from '@automataframework/core'

type Point = readonly [number, number, number]
// How many steps the orbit camera may come in, and how much closer each step is.
const steps = 4
const step = 0.72

// With no level to ask, nothing cuts away and the camera never steps in.
const still = {
  cut: (): readonly string[] => [],
  stepped: (): number => 0,
  pull: (wanted: [number, number, number], _pivot: Point, _feet: Point): [number, number, number] => wanted,
}

/**
 * The orbit camera keeps the player in sight: a ray from the camera to the player marks the level pieces it crosses,
 * and the ones tagged `cutaway` draw dithered. In a tight spot, or when a piece that cannot cut away blocks, or more
 * than two do, the camera steps in until the player shows. With no query nothing cuts away and it never steps in.
 */
export function createCutaway(query: SceneQuery | undefined, level: Level) {
  if (!query) return still
  const tags = new Set([...level.boxes, ...level.ramps].filter((piece) => piece.cutaway).map((piece) => piece.id))
  let cut: string[] = []
  let stepped = 0
  const blockers = (from: Point, to: Point): string[] => {
    const found: string[] = []
    for (let n = 0; n < 8; n += 1) {
      const hit = query.castRay(from, to, found)
      if (!hit) break
      found.push(hit.id)
    }
    return found
  }
  return {
    cut: (): readonly string[] => cut,
    stepped: (): number => stepped,
    pull(wanted: [number, number, number], pivot: Point, feet: Point): [number, number, number] {
      let at = wanted
      stepped = 0
      let blocking = blockers(at, pivot)
      // In a tight spot it always comes in at least two steps.
      const least = isTight(level, feet) ? 2 : 0
      const hidden = (): boolean => blocking.length > 2 || blocking.some((id) => !tags.has(id))
      while (stepped < steps && (stepped < least || hidden())) {
        stepped += 1
        at = pivot.map((p, i) => p + ((wanted[i] ?? 0) - p) * step ** stepped) as [number, number, number]
        blocking = blockers(at, pivot)
      }
      cut = blocking.filter((id) => tags.has(id))
      return at
    },
  }
}
