import type { Inputs, SimulationHost, State } from '@automataframework/core'

declare const AUTOMATA_PLAYTEST: boolean
export const on = typeof AUTOMATA_PLAYTEST !== 'undefined' && AUTOMATA_PLAYTEST

export type PlaytestTap = {
  begin(state: State<unknown>): void
  step(inputs: Inputs, tick: number): void
  ended(outcome: 'win' | 'lose'): void
}

export const taps = on ? new WeakMap<SimulationHost, PlaytestTap>() : undefined
// A named function lets the game build discard the import before Vite creates its preload chunk.
function loadRecorder() {
  return import('./recorder.ts')
}
export const openRecorder = on ? loadRecorder : undefined
