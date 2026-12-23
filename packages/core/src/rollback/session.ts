import { type Context, createContext, provide } from '../world/context.ts'
import { type Game, type Playable, type PlayerInput, type Start, gameRun, playable, newState } from '../runtime/game.ts'
import { startingPlayers } from '../runtime/players.ts'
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

export type RollbackOptions = {
  place: number
  context?: Context
  about?: { game: string; build: string }
  send?(input: RollbackInput): void
  hash?(confirmed: Play['end']): void
  effects?(effects: RollbackEffects): void
}

/** Tick t is the state before input t. Only confirmed inputs can enter the recording. */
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
  const { place, context: own = createContext(), about = { game: '', build: '' } } = options
  const begun = startingPlayers(structuredClone(start))
  const places = Array.from({ length: start.players }, (_, index) => index)
  let state = provide(own, () => newState(game, start))
  let ring = createRing(mementoOf(state, own), places)
  let recording = addingRuns()
  let firstKept = 0
  let confirmed = 0
  let rollbacks = 0
  let ahead = 0
  let silentUntil = 0

  const end = () => ({ tick: confirmed, hash: hashSerialized(ring.at(confirmed).state) })
  const waiting = () => state.tick - confirmed >= mostRollbackTicks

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
    }
  }

  function simulate() {
    const tick = state.tick
    state = step(game, state, ring.inputsForStep(tick))
    ring.save(mementoOf(state, own))
    collectEffects(
      gameRun(playable(game), state).simulation,
      tick,
      ring.frame(tick).seen,
      tick < silentUntil ? undefined : options.effects,
    )
  }

  function reconcile() {
    const present = state.tick
    const earliest = ring.correction(present)
    if (earliest < present) {
      rollbacks++
      // Rebuild the current run without presenting the intervening replay ticks.
      const run = gameRun(playable(game), state)
      run.correcting = true
      try {
        state = restoreMemento(ring.at(earliest))
        run.replace(state)
        while (state.tick < present && state.outcome === null) simulate()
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
    const previous = state.tick
    state = provide(own, () => restoreMemento(saved))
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
    advance: (read?: () => PlayerInput) => provide(own, () => advance(read)),
    catchUp: (target: number, read?: () => PlayerInput) => provide(own, () => catchUp(target, read)),
    capture: () => structuredClone(ring.at(confirmed)),
    restore,
    play: (): Play & { whole: boolean } => ({
      ...playOf(begun, about, recording.runs, end()),
      whole: firstKept === 0,
    }),
  }
}
