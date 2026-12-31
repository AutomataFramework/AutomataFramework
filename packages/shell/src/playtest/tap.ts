import type { Inputs, SimulationHost, State } from '@automataframework/core'

declare const AUTOMATA_PLAYTEST: boolean
export const on = typeof AUTOMATA_PLAYTEST !== 'undefined' && AUTOMATA_PLAYTEST

export type PlaytestTap = {
  begin(state: State<unknown>): void
  step(inputs: Inputs, tick: number): void
  ended(outcome: 'win' | 'lose'): void
}

export const taps = on ? new WeakMap<SimulationHost, PlaytestTap>() : undefined
// Keep the define next to the import. The game build prunes chunks before it folds the shell's bundled 'on' variable.
export const openRecorder = on && AUTOMATA_PLAYTEST ? () => import('./recorder.ts') : undefined
