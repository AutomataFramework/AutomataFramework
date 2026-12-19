import { clamp } from '../maths/numbers.ts'

// Update Method: time is counted in the game's ticks, never read from a clock, so saves and replays keep it. A timer is
// one number, the tick it ends at, kept wherever the game keeps anything; a cooldown is the same timer.

/** The game's steps in a second: the one step rate. */
export const ticksPerSecond = 60
/** Whole ticks in `seconds`, rounded. */
export const ticksFromSeconds = (seconds: number): number => Math.round(seconds * ticksPerSecond)
export const secondsFromTicks = (ticks: number): number => ticks / ticksPerSecond

/** What a timer reads: only the state's tick. */
export type Ticking = { readonly tick: number }

/** A timer that ends `ticks` from now: the tick it ends at. */
export const timerAfter = (state: Ticking, ticks: number): number => state.tick + ticks
/** True from the tick the timer ends at. */
export const timerDone = (state: Ticking, timer: number): boolean => state.tick >= timer
/** Ticks until the timer ends, never under 0. */
export const timerLeft = (state: Ticking, timer: number): number => (timer > state.tick ? timer - state.tick : 0)
/** How far through a timer of `length` ticks: 0 at its start, 1 at its end, never outside (for a bar or a tween). */
export const timerShare = (state: Ticking, timer: number, length: number): number =>
  length <= 0 ? 1 : clamp(1 - (timer - state.tick) / length)
