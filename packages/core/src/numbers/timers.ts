// Update Method: time is counted in the game's ticks, never read from a clock, so saves and replays keep it. A timer is
// one number, the tick it ends at, kept wherever the game keeps anything; a cooldown is the same timer.

/** The game's steps in a second: the one step rate. */
export const ticksPerSecond = 60
/** Whole ticks in `seconds`, rounded. */
export const ticksFromSeconds = (seconds: number): number => Math.round(seconds * ticksPerSecond)
export const secondsFromTicks = (ticks: number): number => ticks / ticksPerSecond

export type Pace = { frozenTicks: number; frozenUntil?: number }
export type Ticking = { readonly tick: number; readonly pace?: Readonly<Pace> }

/** Gameplay deadlines stand still while input and network ticks advance. */
export function gameTick(source: Ticking | { readonly state: Ticking }): number {
  const state = 'state' in source ? source.state : source
  return state.tick - (state.pace?.frozenTicks ?? 0)
}

export const frozen = (state: Ticking) => state.tick < (state.pace?.frozenUntil ?? 0)
