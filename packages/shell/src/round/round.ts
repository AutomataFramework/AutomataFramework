import {
  simulationOf,
  type Ask,
  type SimulationHost,
  type Game,
  type Inputs,
  type Round,
  type State,
  cue,
  feedback,
  takeFeedback,
  hashState,
  recordRound,
  seekRound,
  step,
  takeBuzzes,
  takeCheckpoint,
  takePopups,
  takeSlowMotion,
  takeSounds,
} from '@automataframework/core'
import { drainCues } from '../access/access.ts'
import { atom } from 'nanostores'
import type { Hud } from '../formats/screen-schemas.ts'
import { on, taps } from '../playtest/tap.ts'
import type { ReplayPort } from '../replay/viewer.ts'

/** The inputs the step to `tick` was handed, read from the round's runs. */
function inputsAt(round: Round, tick: number): Inputs {
  const part = round.parts.findLast((one) => one.memento.tick < tick) ?? round.parts[0]
  let left = tick - 1 - (part?.memento.tick ?? 0)
  for (const [ticks, inputs] of part?.runs ?? []) {
    if (left < ticks) return structuredClone(inputs)
    left -= ticks
  }
  return [{ down: [], sticks: {} }]
}

/**
 * The last round played, kept as events for a game that can show it (`on`: one of its screens has a `watch-replay`
 * button), and the slow moment the game asked for on its last step, in play or in a replay. The session calls `begin`
 * as play begins from a whole state, `note` and `stepped` around each step; `port` is the round for the replay's
 * viewer (ports and adapters), stepping the session's own game through `game`'s `get` and `set`.
 */
export function keepRounds<GameState>(options: {
  game: Game<GameState>
  own: SimulationHost
  on: boolean
  state: { get(): State<GameState>; set(next: State<GameState>): void }
}) {
  const { game, own, state } = options
  let recording: ReturnType<typeof recordRound> | undefined
  let round: Round | undefined
  let slow = 1
  // Whether the last replay ended on the round's own hash; null before it ends.
  let same: boolean | null = null
  // A save can land on the very same tick as the abandoned round. Invalidate its feedback even without recording.
  const generation = atom(0)
  const invalidate = () => generation.set(generation.get() + 1)
  const hasReplay = atom(false)
  const changedBars = new Set<Hud['items'][number]>()
  const at = (next: State<GameState>): void => {
    state.set(next)
    slow = takeSlowMotion(simulationOf(own))
  }
  return {
    generation,
    invalidate,
    hasReplay,
    changedBars,
    /** The slowest speed the game asked for on its last step, or 1. */
    slow: (): number => slow,
    same: (): boolean | null => same,
    /** Play begins from a whole state (a new game, a retry, the next episode, a load): a new round replaces the last. */
    begin(): void {
      invalidate()
      changedBars.clear()
      slow = 1
      if (on) taps?.get(own)?.begin(state.get())
      if (!options.on) return
      round = undefined
      hasReplay.set(false)
      recording = recordRound(state.get() as State<unknown>)
    },
    note(inputs: Inputs): void {
      if (on) taps?.get(own)?.step(inputs, state.get().tick)
      recording?.note(structuredClone(inputs))
    },
    /** After each step of play, with whether it called `checkpoint()`; the round is kept once the game has an outcome. */
    stepped(marked: boolean): void {
      slow = takeSlowMotion(simulationOf(own))
      const now = state.get()
      if (on && now.outcome) taps?.get(own)?.ended(now.outcome)
      if (!recording) return
      recording.stepped(now as State<unknown>, marked)
      if (now.outcome === null) return
      round = recording.finish(now as State<unknown>)
      recording = undefined
      hasReplay.set(true)
    },
    /** The kept round for the viewer, or undefined while none is kept. */
    port(): ReplayPort | undefined {
      const kept = round
      if (!kept) return undefined
      const seek = (tick: number): void => {
        invalidate()
        same = null
        at(seekRound(game, kept, tick, own))
        takeFeedback(simulationOf(own))
      }
      return {
        first: kept.first,
        last: kept.last,
        marks: kept.marks,
        seek,
        step(): void {
          const inputs = inputsAt(kept, state.get().tick + 1)
          at(step(game, state.get(), inputs))
          takeCheckpoint(simulationOf(own))
          if (state.get().tick < kept.last) return
          same = hashState(state.get() as State<unknown>) === kept.end?.hash
          if (!same)
            console.warn(
              'This round did not play back the same. A game that reads a clock or Math.random gives a different replay.',
            )
        },
        drain(keep: boolean): Ask[] {
          const simulation = simulationOf(own)
          const sounds = takeSounds(simulation, keep)
          const cues = drainCues(own)
          const items = takeFeedback(simulation)
          takeBuzzes(simulation)
          takePopups(simulation)
          if (!keep || !simulation) return sounds
          // The music plays on untouched: only the effects are asked again, and the cues are left to be shown.
          for (const item of items)
            if (item.type !== 'rumble' && item.type !== 'screen' && item.type !== 'tip') feedback(simulation, item)
          for (const { words, ...where } of cues) cue(simulation, words, where as Parameters<typeof cue>[2])
          return sounds
        },
        close: () => seek(kept.last),
      }
    },
  }
}
