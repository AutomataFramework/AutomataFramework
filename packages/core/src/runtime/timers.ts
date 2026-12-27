import { gameTick } from '../numbers/timers.ts'
import type { Simulation } from '../engine/types.ts'
import { clamp } from '../numbers/numbers.ts'
/** Return the gameplay tick when a delay ends.
 * @param simulation - Running game.
 * @param ticks - Length of the delay in ticks.
 * @example `timerAfter(simulation, 30)` */
export const timerAfter = (simulation: Simulation, ticks: number): number => gameTick(simulation) + ticks
/** Check whether a gameplay deadline has passed or arrived.
 * @param simulation - Running game.
 * @param timer - Deadline returned by timerAfter.
 * @example `timerDone(simulation, end)` */
export const timerDone = (simulation: Simulation, timer: number): boolean => gameTick(simulation) >= timer
/**
 * Ticks until the timer ends, never under 0.
 * @param simulation - Simulation supplying game time.
 * @param timer - Expiry tick.
 */
export const timerLeft = (simulation: Simulation, timer: number): number =>
  timer > gameTick(simulation) ? timer - gameTick(simulation) : 0
/**
 * How far through a timer of `length` ticks: 0 at its start, 1 at its end, never outside (for a bar or a tween).
 * @param simulation - Simulation supplying game time.
 * @param timer - Expiry tick.
 * @param length - Original duration in ticks.
 */
export const timerShare = (simulation: Simulation, timer: number, length: number): number =>
  length <= 0 ? 1 : clamp(1 - (timer - gameTick(simulation)) / length)
