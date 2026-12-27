import { gameTick } from '../numbers/timers.ts'
import { type Vector2D, distanceSquared2D, moveToward2D } from '../numbers/vector-2d.ts'
import type { Ticking } from '../numbers/timers.ts'

/** Describes a candidate for interaction targeting. */
export type Reachable = { id: number; position2D: Vector2D }
/** Tracks a selected target and its expiry tick. */
export type Target = { id: number | null; until: number }

/**
 * Keep the returned target in the game state. A manual choice can set its own hold deadline.
 * @param state - Game clock.
 * @param target - Current selection.
 * @param from - Search origin.
 * @param facing - Facing direction.
 * @param things - Reachable candidates.
 */
export function pickTarget(
  state: Ticking,
  target: Target,
  from: Vector2D,
  facing: Vector2D,
  things: readonly Reachable[],
  { reach = 48, holdTicks = 12 }: { reach?: number; holdTicks?: number } = {},
): Target {
  const facingSquared = facing.x * facing.x + facing.y * facing.y
  let best: number | null = null
  let bestFaced = false
  let nearest = Infinity
  for (const { id, position2D } of things) {
    const squared = distanceSquared2D(from, position2D)
    if (squared > reach * reach) continue
    if (target.id === id && gameTick(state) < target.until) return target
    const dot = facing.x * (position2D.x - from.x) + facing.y * (position2D.y - from.y)
    const faced = dot > 0 && 2 * dot * dot >= facingSquared * squared
    if (bestFaced && !faced) continue
    if (faced === bestFaced && squared > nearest) continue
    if (faced === bestFaced && squared === nearest && best !== null && id >= best) continue
    best = id
    bestFaced = faced
    nearest = squared
  }
  if (best === target.id) return target
  return { id: best, until: best === null ? 0 : gameTick(state) + holdTicks }
}

/**
 * Move in place once per tick. Remove the pick-up from play when this returns 'taken'.
 * @param pickup - Pickup location.
 * @param player - Player location.
 */
export function pullPickup2D(
  pickup: Vector2D,
  player: Vector2D,
  { pullReach, takeReach, speed }: { pullReach: number; takeReach: number; speed: number },
): 'idle' | 'pulled' | 'taken' {
  const squared = distanceSquared2D(pickup, player)
  if (squared <= takeReach * takeReach) return 'taken'
  if (squared > pullReach * pullReach) return 'idle'
  moveToward2D(pickup, player, speed, pickup)
  return distanceSquared2D(pickup, player) <= takeReach * takeReach ? 'taken' : 'pulled'
}
