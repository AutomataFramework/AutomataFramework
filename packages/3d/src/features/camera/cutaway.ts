import type { Level, SceneQuery } from '@automataframework/core'
import { isTight } from '@automataframework/core'

type Point = readonly [number, number, number]
// How many steps the orbit camera may come in, and how much closer each step is.
const steps = 4
const step = 0.72

/**
 * The orbit camera keeps the player in sight: a ray from the camera to the player marks the level pieces it crosses,
 * and the ones tagged `cutaway` draw dithered. In a tight spot, or when a piece that cannot cut away blocks, or more
 * than two do, the camera steps in until the player shows. With no query nothing cuts away and it never steps in.
 */
export function createCutaway(query: SceneQuery | undefined, level: Level) {
  const tags = new Set([...level.boxes, ...level.ramps].filter((piece) => piece.cutaway).map((piece) => piece.id))
  let cut: string[] = []
  let stepped = 0
  const blockers = (from: Point, to: Point): string[] => {
    const found: string[] = []
    for (let n = 0; n < 8 && query; n += 1) {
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
      const tight = isTight(level, feet)
      const hidden = (): boolean => blocking.length > 2 || blocking.some((id) => !tags.has(id))
      while (query && stepped < steps && ((tight && stepped < 2) || hidden())) {
        stepped += 1
        at = pivot.map((p, i) => p + ((wanted[i] ?? 0) - p) * step ** stepped) as [number, number, number]
        blocking = blockers(at, pivot)
      }
      cut = blocking.filter((id) => tags.has(id))
      return at
    },
  }
}
