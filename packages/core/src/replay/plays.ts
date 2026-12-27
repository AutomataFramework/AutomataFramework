import { createSimulationHost, type InsideHost, type SimulationHost } from '../world/host.ts'
import { type Game, type Playable, type Inputs, type Start, type State, newState, runReload } from '../runtime/game.ts'
import type { Applied, Transaction } from '../edits/types.ts'
import { editContent, keepContent } from '../transactions/live.ts'
import { takeReloaded } from '../content/load-game-content.ts'
import { startingPlayers } from '../input-frame/input.ts'
import { step } from '../runtime/tick.ts'
import { upgrade } from '../content/upgrade.ts'
import { cloneSnapshot } from './clone.ts'
import { hashState } from './hash.ts'

/** Every input a player made, in runs of the same inputs, and where the play ended: enough to play it again exactly. */
export type Play = {
  format: 1
  id: string
  game: string
  build: string
  seed: number
  players: number
  owned?: readonly string[]
  here?: number[]
  /** For a game in episodes: the episode played, and what the one before handed on. Left out when there is none. */
  episode?: string
  carried?: unknown
  plus?: Start['plus']
  runs: [ticks: number, inputs: Inputs][]
  /** Content edits made while it was played. `tick` is where the game was, so an edit goes in before the next tick. */
  edits?: { tick: number; transaction: Transaction }[]
  end: { tick: number; hash: string }
}

/** Inputs in runs: how many ticks in a row had the same inputs, and what they were. */
export type Runs = Play['runs']

/**
 * Adds each tick's inputs to `runs`, as a copy, lengthening the last run when they are the same (the one run helper a
 * `Play` and a round share). Gives back the copy, which is what the game is handed.
 */
export function addingRuns(runs: Runs = []): { runs: Runs; add(inputs: Inputs): Inputs } {
  let lastText = JSON.stringify(runs.at(-1)?.[1])
  return {
    runs,
    add(inputs) {
      const copy = cloneSnapshot(inputs)
      const text = JSON.stringify(copy)
      const last = runs[runs.length - 1]
      if (last && text === lastText) last[0] += 1
      else runs.push([1, copy])
      lastText = text
      return copy
    },
  }
}

/**
 * Steps `state` through `runs`, each tick with a copy of its inputs, stopping after `most` ticks. `between` runs before
 * each of them and once at the end, and may start the run again.
 */
export function playRuns<GameState>(
  game: Playable<GameState>,
  state: State<GameState>,
  runs: Runs,
  most = Number.POSITIVE_INFINITY,
  between = (now: State<GameState>) => now,
): State<GameState> {
  let played = 0
  let next = state
  for (const [ticks, inputs] of runs) {
    for (let n = 0; n < ticks && played < most; n += 1, played += 1)
      next = step(game, between(next), cloneSnapshot(inputs))
  }
  return between(next)
}

/**
 * Edits the content of a running game between two ticks. Before the first tick there is nothing to keep, so the run
 * begins again from the new files.
 */
function edited<GameState>(
  game: Playable<GameState>,
  state: State<GameState>,
  start: Start,
  transaction: Transaction,
  own: SimulationHost,
): { applied: Applied; state: State<GameState> } {
  const applied = editContent(own, transaction)
  if (!applied.ok) return { applied, state }
  const ids = takeReloaded(own)
  if (state.tick === 0) return { applied, state: newState(game, start, own) }
  runReload(game, state, ids)
  return { applied, state }
}

export function playOf(
  start: Start,
  about: { game: string; build: string },
  runs: Runs,
  end: Play['end'],
  edits: NonNullable<Play['edits']> = [],
): Play {
  return {
    format: 1,
    id: `play-${start.seed}`,
    ...about,
    seed: start.seed,
    players: start.players,
    ...(start.owned && { owned: [...start.owned] }),
    ...(start.here ? { here: [...start.here] } : {}),
    ...(start.episode === undefined ? {} : { episode: start.episode }),
    ...(start.plus && { plus: structuredClone(start.plus) }),
    ...(start.carried === undefined ? {} : { carried: structuredClone(start.carried) }),
    runs: structuredClone(runs),
    ...(edits.length && { edits: structuredClone(edits) }),
    end,
  }
}

/**
 * `about` says which game and build made the play; a replay in CI uses it to find the right one. `edit` changes the
 * content that `own` has loaded, and the play keeps the edit with its tick.
 * @param game - Game to record.
 * @param start - Initial player and seed settings.
 * @param about - Game and build identifiers.
 * @param own - Host for the recording.
 */
export function recordPlay<GameState>(
  game: Playable<GameState>,
  start: Start,
  about: { game: string; build: string } = { game: '', build: '' },
  own = createSimulationHost(),
): { push(inputs: Inputs): State<GameState>; edit(transaction: Transaction): Applied; finish(): Play } {
  let state = newState(game, start, own)
  const begun = startingPlayers(start)
  const { runs, add } = addingRuns()
  const edits: NonNullable<Play['edits']> = []
  return {
    push(inputs) {
      state = step(game, state, add(inputs))
      return state
    },
    edit(transaction) {
      const { tick } = state
      const next = edited(game, state, begun, transaction, own)
      state = next.state
      if (next.applied.ok) edits.push({ tick, transaction: { ...transaction, ops: next.applied.ops } })
      return next.applied
    },
    finish: () => playOf(begun, about, runs, { tick: state.tick, hash: hashState(state) }, edits),
  }
}

/**
 * Plays the recording again from its seed. `same` says the end is the very one it was recorded with. The edits of the
 * play go in at their ticks, and at the end the content of `own` is what it was before.
 * @param game - Game to run.
 * @param play - Recorded play data.
 * @param own - Host for the replay.
 */
export function replayPlay<GameState>(
  game: Game<GameState>,
  play: Play,
  own?: SimulationHost,
): { state: State<GameState>; hash: string; same: boolean }
export function replayPlay<GameState>(
  game: Playable<GameState>,
  play: Play,
  own?: SimulationHost,
): { state: State<GameState>; hash: string; same: boolean }
export function replayPlay<GameState>(
  game: Playable<GameState>,
  play: Play,
  own = createSimulationHost(),
): { state: State<GameState>; hash: string; same: boolean } {
  const upgraded = upgrade('play', play, own.plan?.kinds.get('play')?.upgrades)
  const file = (upgraded.ok ? upgraded.value : play) as Play
  const begun: Start = { players: file.players, seed: file.seed }
  if (file.owned) begun.owned = file.owned
  if (file.here !== undefined) begun.here = file.here
  if (file.episode !== undefined) begun.episode = file.episode
  if (file.plus) begun.plus = structuredClone(file.plus)
  if (file.carried !== undefined) begun.carried = structuredClone(file.carried)
  const wasReplaying = own.replaying
  const edits = [...(file.edits ?? [])]
  const putBack = edits.length ? keepContent(own) : undefined
  own.replaying = true
  try {
    const begunState = newState(game, begun, own)
    if (!upgraded.ok) return { state: begunState, hash: '', same: false }
    let refused = false
    const state = playRuns(game, begunState, file.runs, undefined, (now) => {
      let next = now
      while (edits[0]?.tick === next.tick) {
        const { transaction } = edits.shift()!
        const { applied, state: after } = edited(game, next, begun, transaction, own)
        refused ||= !applied.ok
        next = after
      }
      return next
    })
    const hash = hashState(state)
    const whole = !refused && edits.length === 0
    return { state, hash, same: whole && hash === file.end.hash && state.tick === file.end.tick }
  } finally {
    putBack?.()
    if (!wasReplaying) (own as InsideHost).replaying = undefined
  }
}
