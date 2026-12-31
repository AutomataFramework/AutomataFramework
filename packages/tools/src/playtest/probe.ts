import type { Vector2D, Vector3D } from '@automataframework/core'

/** A location on the playfield, optionally paired with its world coordinates. */
export type PlaytestPlace = { position2D: Vector2D; position3D?: Vector3D }
/** A danger tracked across ticks by id. Set visible to false for hidden threats. */
export type PlaytestHazard = PlaytestPlace & { id: string; radius: number; visible?: boolean }
/** Saved game data at one tick, including the current random seed and any shared resources. */
export type PlaytestSnapshot<GameState = unknown> = {
  tick: number
  seed: number
  outcome: 'win' | 'lose' | null
  game: GameState
  shared?: Record<string, unknown>
}

export const defaultThresholds = { hitFlash: 0.5, vitalityDrop: 0.25 }
export type PlaytestThresholds = typeof defaultThresholds

/** Export a probe from src/playtest.ts to interpret saved game data for headless playtests.
 * Readers receive a snapshot and, for player readings, a zero-based player number.
 */
export type PlaytestProbe<GameState = unknown> = {
  /** Fraction of the goal reached. */
  progress?(snapshot: PlaytestSnapshot<GameState>, player: number): number
  /** Remaining health as a fraction of full health. */
  vitality?(snapshot: PlaytestSnapshot<GameState>, player: number): number
  /** Cumulative score or value collected. */
  reward?(snapshot: PlaytestSnapshot<GameState>, player: number): number
  /** Current player location. */
  place?(snapshot: PlaytestSnapshot<GameState>, player: number): PlaytestPlace
  /** Threats that could hurt a player. */
  hazards?(snapshot: PlaytestSnapshot<GameState>): readonly PlaytestHazard[]
  /** Places where a player can take a risk for a reward. */
  risks?(snapshot: PlaytestSnapshot<GameState>): readonly PlaytestPlace[]
  /** Visible bounds in the same coordinates as position2D. */
  view2D?(
    snapshot: PlaytestSnapshot<GameState>,
    player: number,
  ): { left: number; top: number; right: number; bottom: number }
  /** Action ids that can evade a threat. */
  evasive?: readonly string[]
  /** Override the flash strength or one-tick health drop that signals a hit. */
  thresholds?: Partial<PlaytestThresholds>
}

export type ReadingStatus = 'probe' | 'fallback' | 'missing'
const defaults = {
  progress: 'fallback',
  vitality: 'fallback',
  reward: 'fallback',
  place: 'missing',
  hazards: 'fallback',
  risks: 'missing',
  view2D: 'missing',
  evasive: 'fallback',
} as const

export function describeReadings(probe?: PlaytestProbe) {
  const readings: Record<keyof typeof defaults, ReadingStatus> = { ...defaults }
  for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) if (probe?.[key]) readings[key] = 'probe'
  return readings
}

export function readProbe(value: unknown): PlaytestProbe {
  if (value === undefined) return {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Expected a probe in src/playtest.ts.')
  for (const [key, member] of Object.entries(value)) {
    if (member === undefined) continue
    if (key === 'evasive' && Array.isArray(member) && member.every((item) => typeof item === 'string')) continue
    if (
      key === 'thresholds' &&
      member &&
      typeof member === 'object' &&
      !Array.isArray(member) &&
      Object.entries(member).every(
        ([name, limit]) =>
          Object.hasOwn(defaultThresholds, name) &&
          (limit === undefined || (typeof limit === 'number' && limit >= 0 && limit <= 1)),
      )
    )
      continue
    if (key !== 'evasive' && Object.hasOwn(defaults, key) && typeof member === 'function') continue
    throw Error(`Invalid probe.${key} in src/playtest.ts.`)
  }
  return value
}
