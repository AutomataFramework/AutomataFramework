import { clamp } from '@automataframework/core'
import type { ReplaySpeed } from '../replay/viewer.ts'

/** A replay's own speeds, as a share of Normal. */
const replaySpeeds: Record<ReplaySpeed, number> = { slow: 0.5, normal: 1, fast: 2 }

/**
 * The one place the speed the game runs at is worked out, as a share of Normal (1), held between a hundredth and ten
 * times. In play it is the player's Game speed (50 to 100, in percent); in a replay, the replay's own speed. Either way
 * it is times the slow moment the game asked for (skipped while Less motion is on) and times the debug window's speed.
 */
export function speedOf(now: {
  replay: ReplaySpeed | null
  gameSpeed: number
  wheel?: number
  slow: number
  lessMotion: boolean
  debug: number
}): number {
  const base = now.replay === null ? now.gameSpeed / 100 : replaySpeeds[now.replay]
  const speed = base * (now.wheel ?? 1) * (now.lessMotion ? 1 : now.slow) * now.debug
  return clamp(speed, 0.01, 10)
}
