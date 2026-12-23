import type { Simulation } from '../engine/types.ts'
import { request } from '../simulation/effects.ts'
import { takeEffects } from '../simulation/run.ts'
import { clamp } from '../numbers/numbers.ts'

const buzzes = request<number>('buzzes', 64)

/**
 * Ask the shell to vibrate for 1 to 1000 milliseconds. Nonpositive durations do nothing.
 */
export function buzz(simulation: Simulation, ms: number): void {
  if (!(ms > 0)) return
  simulation.emit(buzzes, clamp(Math.round(ms), 1, 1000))
}

export function takeBuzzes(simulation: Simulation | undefined): number[] {
  return simulation ? takeEffects(simulation, buzzes) : []
}
