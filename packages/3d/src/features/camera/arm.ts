import type { SceneQuery } from '@automataframework/core'

type Point = readonly [number, number, number]
export type Tier = 'far' | 'middle' | 'near'

/** How far each tier keeps the camera from the player's shoulder, and how close a wall must be to choose it. */
export const tiers = { far: 6, middle: 3.5, near: 1.5 } as const
// A camera on the line between two tiers would jump back and forth; it must be this much past the line to move.
const give = 0.4
const radius = 0.3

/**
 * The over-the-shoulder spring arm: a ball swept from the pivot toward where the camera wants to be finds the
 * nearest wall, and the camera steps in through three tiers (far, middle, near) to stay in front of it. At near the
 * player is drawn see-through. With no query it stays at far.
 */
export function createArm(query: SceneQuery | undefined) {
  let tier: Tier = 'far'
  return {
    tier: (): Tier => tier,
    /** Where the camera goes, from where the body put it (`wanted`) and the pivot it circles. */
    pull(wanted: [number, number, number], pivot: Point): [number, number, number] {
      const [dx, dy, dz] = [wanted[0] - pivot[0], wanted[1] - pivot[1], wanted[2] - pivot[2]]
      const length = Math.hypot(dx, dy, dz)
      if (length === 0) return wanted
      const reach = pivot.map((p, i) => p + ([dx, dy, dz][i] ?? 0) * (tiers.far / length)) as unknown as Point
      const hit = query?.castShape(pivot, reach, radius)
      const clear = hit ? hit.distance : tiers.far
      tier = choose(tier, clear, hit === null)
      const arm = Math.min(tiers[tier], Math.max(0.3, clear - radius), length)
      return [pivot[0] + (dx / length) * arm, pivot[1] + (dy / length) * arm, pivot[2] + (dz / length) * arm]
    },
  }
}

const rank: Record<Tier, number> = { near: 0, middle: 1, far: 2 }
const plain = (clear: number): Tier => (clear >= tiers.far ? 'far' : clear >= tiers.middle ? 'middle' : 'near')

/**
 * The tier for this much clear room. Stepping in is at once, so the camera never goes through the wall; stepping out
 * needs `give` more room than the line, unless nothing at all is in the way.
 */
export function choose(last: Tier, clear: number, open = false): Tier {
  if (open) return 'far'
  const now = plain(clear)
  if (rank[now] <= rank[last]) return now
  const out = plain(clear - give)
  return rank[out] > rank[last] ? out : last
}
