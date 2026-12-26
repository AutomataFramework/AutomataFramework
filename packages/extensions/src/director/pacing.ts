import {
  clamp,
  qualityOf,
  setQuality,
  ticksPerSecond,
  type RuleMemory,
  type RuleManager,
  type Simulation,
} from '@automataframework/core'
import type { DirectorFile } from '../director-content/schema.ts'
import type { SequenceData } from '../sequences/runner.ts'
import type { StoryTurn } from './phases.ts'

type Pacing = NonNullable<DirectorFile['pacing']>
type BandState = { band?: string; bandTicks: number; restTicks: number; pending: number }
export type PacingState = { pacing?: BandState }

function counters(state: PacingState) {
  return (state.pacing ??= { bandTicks: 0, restTicks: 0, pending: 0 })
}

export function pacingPlan(
  pacing: Pacing,
  rules: RuleManager<SequenceData>,
  read: (simulation: Simulation) => PacingState,
) {
  const { bands, quality, fallPerSecond } = pacing
  for (const { event, amount } of pacing.raise) {
    rules.onTrigger(event, ({ simulation, params }) => {
      const state = counters(read(simulation))
      const strength = params?.strength
      if (!state.restTicks)
        state.pending += amount * (typeof strength === 'number' && Number.isFinite(strength) ? clamp(strength) : 1)
    })
  }
  return (state: PacingState, memory: RuleMemory, turn: StoryTurn) => {
    const own = counters(state)
    const previous = qualityOf(memory, quality)
    const tension = clamp((typeof previous === 'number' ? previous : 0) + own.pending - fallPerSecond / ticksPerSecond)
    setQuality(memory, quality, tension)
    own.pending = 0
    if (own.restTicks) own.restTicks--
    const current = bands.find((band) => band.id === own.band)
    const next = bands.findLast((band) => band.from <= tension)!
    if (current === next || own.bandTicks < (current?.stayTicks ?? 0)) {
      own.bandTicks++
      return
    }
    own.band = next.id
    own.bandTicks = 1
    if (bands.length > 1 && next === bands.at(-1)) own.restTicks = pacing.restTicks ?? 0
    if (next.then) turn.run(next.then)
  }
}
