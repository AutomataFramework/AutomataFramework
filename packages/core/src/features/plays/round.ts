import { clamp } from '../maths/numbers.ts'
import { type Context, context } from '../context/context.ts'
import type { Game, Inputs, State } from '../game/game.ts'
import { type Serialized, restoreState, serialize } from '../game/serialize.ts'
import { hashState } from './hash.ts'
import { type Runs, addingRuns, playRuns } from './plays.ts'

// A Memento every 5 seconds of game time, and at most the last 10 minutes kept. The two numbers live here only.
const mementoEvery = 300
const mostTicks = 36_000

/**
 * The state at one tick (Memento), with what the inputs of the tick before left behind (`now` for `wasPressed`, the
 * presses for `takePress`), so play goes on from it exactly as it went.
 */
type Memento = { tick: number; state: Serialized<unknown>; now: Inputs; presses: Context['presses'] }

/**
 * A round kept as events (event sourcing): parts that each begin with a Memento and hold the inputs played from it, in
 * runs. `first` and `last` are the ticks it spans; `marks` the ticks a step called `checkpoint()` on; `end` the tick and
 * hash it finished on, once finished.
 */
export type Round = {
  first: number
  last: number
  marks: number[]
  end: { tick: number; hash: string } | null
  parts: { memento: Memento; runs: Runs }[]
}

const mementoOf = (state: State<unknown>, own: Context): Memento =>
  structuredClone({ tick: state.tick, state: serialize(state), now: own.now, presses: own.presses })

/**
 * Keeps the round that begins at `state` (a new game, a retry, a load): `note(inputs)` before each step, `stepped(state,
 * marked)` after it, with `marked` from `takeCheckpoint()`, and `finish(state)` at its outcome. A step that did not move
 * the game on (it already had an outcome) is not kept. Past `most` ticks the oldest part is dropped, so memory is
 * bounded however long a round runs. `every` and `most` are for tests.
 */
export function recordRound(
  state: State<unknown>,
  options: { every?: number; most?: number } = {},
): {
  note(inputs: Inputs): void
  stepped(state: State<unknown>, marked: boolean): void
  finish(state: State<unknown>): Round
} {
  const every = options.every ?? mementoEvery
  const most = options.most ?? mostTicks
  const own = context()
  const round: Round = { first: state.tick, last: state.tick, marks: [], end: null, parts: [] }
  let adding = addingRuns()
  const begin = (from: State<unknown>): void => {
    adding = addingRuns()
    round.parts.push({ memento: mementoOf(from, own), runs: adding.runs })
  }
  begin(state)
  let noted: Inputs | undefined
  return {
    note(inputs) {
      noted = inputs
    },
    stepped(next, marked) {
      const inputs = noted
      noted = undefined
      if (inputs === undefined || next.tick !== round.last + 1) return
      adding.add(inputs)
      round.last = next.tick
      if (marked) round.marks.push(next.tick)
      if ((next.tick - round.first) % every === 0) begin(next)
      while (round.parts.length > 1 && round.last - (round.parts[0] as Round['parts'][number]).memento.tick > most) {
        round.parts.shift()
        const first = (round.parts[0] as Round['parts'][number]).memento.tick
        round.first = first
        round.marks = round.marks.filter((tick) => tick >= first)
      }
    },
    finish(end) {
      round.end = { tick: end.tick, hash: hashState(end) }
      return round
    },
  }
}

/**
 * The state at exactly `tick` of `round`, held to its first and last tick: the nearest Memento at or before it put
 * back, then the noted inputs played forward. A checkpoint or slow moment asked on the way is cleared: a jump is not
 * play. (Sounds, buzzes and pop-ups asked on the way are left for the caller, which plays none of them.)
 */
export function seekRound<GameState>(game: Game<GameState>, round: Round, tick: number): State<GameState> {
  const wanted = clamp(Math.round(tick), round.first, round.last)
  const part = round.parts.findLast((one) => one.memento.tick <= wanted) as Round['parts'][number]
  const back = restoreState(structuredClone(part.memento.state) as Serialized<GameState>)
  // A round's own Memento was made by this game, so every kind of thing in it is known.
  if (!back.ok) throw new Error(`A replay has a "${back.missing}" this game does not have.`)
  const own = context()
  own.now = structuredClone(part.memento.now)
  own.presses = structuredClone(part.memento.presses)
  const state = playRuns(game, back.state, part.runs, wanted - part.memento.tick)
  own.checkpoint = false
  own.slowMotion = 1
  return state
}
