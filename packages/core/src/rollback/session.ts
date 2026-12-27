import type { createLoadBoundary } from '../requests/load.ts'
import { type SimulationHost, createSimulationHost } from '../world/host.ts'
import { type Game, type Playable, type PlayerInput, type Start, gameRun, playable, newState } from '../runtime/game.ts'
import { startingPlayers } from '../input-frame/input.ts'
import { step } from '../runtime/tick.ts'
import { hashSerialized } from '../replay/hash.ts'
import { type Memento, mementoOf, restoreMemento } from '../replay/memento.ts'
import { type Play, addingRuns, playOf } from '../replay/plays.ts'
import { type RollbackEffects, collectEffects } from './effects.ts'
import {
  driftTicks,
  hashEveryTicks,
  inputDelayTicks,
  mostCatchUpTicks,
  mostPlayTicks,
  mostRollbackTicks,
  skipEveryTicks,
} from './numbers.ts'
import { type RollbackInput, type RollbackMessage, actions, createRing } from './ring.ts'

/** Configures a rollback game session. */
export type RollbackOptions = {
  loads?: ReturnType<typeof createLoadBoundary>
  place: number
  context?: SimulationHost
  about?: { game: string; build: string }
  send?(input: RollbackInput): void
  hash?(confirmed: Play['end']): void
  effects?(effects: RollbackEffects): void
}

/**
 * Tick t is the state before input t. Only confirmed inputs can enter the recording.
 * @param game - Game to simulate.
 * @param start - Initial run settings.
 * @param options - Peer and session configuration.
 */
export function createRollbackSession<GameState>(
  game: Game<GameState>,
  start: Start,
  options: RollbackOptions,
): ReturnType<typeof session<GameState>>
export function createRollbackSession<GameState>(
  game: Playable<GameState>,
  start: Start,
  options: RollbackOptions,
): ReturnType<typeof session<GameState>>
export function createRollbackSession<GameState>(game: Playable<GameState>, start: Start, options: RollbackOptions) {
  return session(game, start, options)
}
function session<GameState>(game: Playable<GameState>, start: Start, options: RollbackOptions) {
  const { place, context: own = createSimulationHost(), about = { game: '', build: '' } } = options
  const begun = startingPlayers(structuredClone(start))
  const places = Array.from({ length: start.players }, (_, index) => index)
  let state = newState(game, start, own)
  let ring = createRing(mementoOf(state, own), places)
  let recording = addingRuns()
  let firstKept = 0
  let confirmed = 0
  let rollbacks = 0
  let ahead = 0
  let silentUntil = 0
  let sampledUntil = 0
  const { loads } = options

  const end = () => ({ tick: confirmed, hash: hashSerialized(ring.at(confirmed).state) })
  const waiting = () => loads?.waiting() || state.tick - confirmed >= mostRollbackTicks

  function confirm() {
    while (confirmed < state.tick && ring.resolve(confirmed).complete) {
      ring.forget(confirmed)
      confirmed++
      recording.add(ring.at(confirmed).now)
      if (confirmed - firstKept > mostPlayTicks) {
        const oldest = recording.runs[0]
        if (oldest && --oldest[0] === 0) recording.runs.shift()
        firstKept++
      }
      if (confirmed % hashEveryTicks === 0) options.hash?.(end())
      loads?.confirm(confirmed)
      if (loads?.waiting()) {
        // A prediction may already have run beyond the portal. Preserve sent inputs for the replay.
        if (state.tick > confirmed) {
          loads.prune(confirmed)
          state = restoreMemento(ring.at(confirmed), own)
          gameRun(playable(game, own), state).state = state
        }
        break
      }
    }
  }

  function simulate() {
    const tick = state.tick
    state = step(game, state, ring.inputsForStep(tick))
    ring.save(mementoOf(state, own))
    const simulation = gameRun(playable(game, own), state).simulation
    loads?.predict(simulation, state.tick)
    collectEffects(simulation, tick, ring.frame(tick), tick < silentUntil ? undefined : options.effects)
  }

  function reconcile() {
    const present = state.tick
    const earliest = ring.correction(present)
    if (earliest < present) {
      rollbacks++
      // Rebuild the current run without presenting the intervening replay ticks.
      const run = gameRun(playable(game, own), state)
      run.correcting = true
      try {
        state = restoreMemento(ring.at(earliest), own)
        run.state = state
        while (state.tick < present && state.outcome === null) simulate()
        if (state.tick < present) loads?.prune(state.tick)
      } finally {
        run.correcting = false
      }
    }
    confirm()
    return present - earliest
  }

  function paced() {
    const leading = state.players.some(({ id }) => id !== place && state.tick > (ring.latest[id] ?? 0) + 1)
    ahead = leading ? ahead + 1 : 0
    return ahead > driftTicks && (ahead - driftTicks - 1) % skipEveryTicks === 0
  }

  function sample(read: () => PlayerInput) {
    const at = state.tick
    if (at < sampledUntil) return
    sampledUntil = at + 1
    const from = at + inputDelayTicks
    const input = { place, from, list: [actions(read())], at }
    ring.receive({ type: 'inputs', ...input }, confirmed, at)
    options.send?.(input)
  }

  function advance(read?: () => PlayerInput) {
    reconcile()
    if (!read || state.outcome !== null || waiting() || paced()) return
    sample(read)
    simulate()
    confirm()
  }

  function catchUp(target: number, read?: () => PlayerInput) {
    const remaining = mostRollbackTicks + 1 - reconcile()
    const until = Math.min(target, state.tick + Math.min(remaining, mostCatchUpTicks))
    while (state.tick < until && state.outcome === null && !waiting()) {
      if (read) sample(read)
      simulate()
      confirm()
    }
  }

  function receive(message: RollbackMessage) {
    ring.receive(message, confirmed, state.tick)
  }

  function restore(saved: Memento<GameState>, messages: readonly RollbackMessage[]) {
    sampledUntil = 0
    const previous = state.tick
    state = restoreMemento(saved, own)
    loads?.prune(saved.tick)
    silentUntil = Math.max(silentUntil, previous)
    ring = createRing(structuredClone(saved), places)
    ahead = 0
    // A keeper behind us can replace the suffix. A gap leaves only a partial recording.
    if (saved.tick < firstKept || saved.tick > confirmed) {
      recording = addingRuns()
      firstKept = saved.tick
    } else if (saved.tick < confirmed) {
      const runs = recording.runs
      let remove = confirmed - saved.tick
      while (remove > 0) {
        const last = runs.at(-1)
        if (!last) break
        const ticks = Math.min(last[0], remove)
        last[0] -= ticks
        remove -= ticks
        if (!last[0]) runs.pop()
      }
      recording = addingRuns(runs)
    }
    confirmed = saved.tick
    for (const message of messages) receive(message)
  }

  return {
    context: own,
    get state() {
      return state
    },
    get confirmed() {
      return confirmed
    },
    get waiting() {
      return waiting()
    },
    get rollbacks() {
      return rollbacks
    },
    get mementos() {
      return ring.size()
    },
    receive,
    advance: (read?: () => PlayerInput) => advance(read),
    catchUp: (target: number, read?: () => PlayerInput) => catchUp(target, read),
    capture: () => structuredClone(ring.at(confirmed)),
    restore,
    play: (): Play & { whole: boolean } => ({
      ...playOf(begun, about, recording.runs, end()),
      whole: firstKept === 0,
    }),
  }
}
