import type { Simulation } from '../engine/types.ts'
import { request } from '../events/effects.ts'
import { takeEffects } from '../simulation/run.ts'
import { clamp } from '../numbers/numbers.ts'

const buzzes = request<{ milliseconds: number; paired: boolean }>('buzzes', 64)

/**
 * Vibrate for 1 to 1000 milliseconds. Nonpositive durations do nothing.
 * @param simulation - Simulation requesting vibration.
 * @param ms - Duration in milliseconds.
 */
export function buzz(simulation: Simulation, ms: number): void {
  if (!(ms > 0)) return
  simulation.emit(buzzes, { milliseconds: clamp(Math.round(ms), 1, 1000), paired: false })
}

// Older consumers read phone pulses separately. Hosts already receive the corresponding rumble.
export function pairedBuzz(simulation: Simulation, milliseconds: number): void {
  simulation.emit(buzzes, { milliseconds, paired: true })
}

/**
 * Drains pending vibration requests.
 * @param simulation - Simulation holding the pulses.
 * @param only - Restrict output to standalone pulses.
 */
export function takeBuzzes(simulation: Simulation | undefined, only?: 'standalone'): number[] {
  const pulses = simulation ? takeEffects(simulation, buzzes) : []
  return pulses.filter((item) => !only || !item.paired).map((item) => item.milliseconds)
}
