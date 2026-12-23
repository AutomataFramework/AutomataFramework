import type { World } from 'koota'
import { createGameWorld } from './world.ts'

export type Command = { name: string; params?: Record<string, string | number | boolean> }

/**
 * One player's input for one tick. `early` is how many ticks early a press of each action may come and still be taken
 * (`takePress`); it travels with the inputs, so a replay reads the times it was recorded with.
 */
export type PlayerInput = {
  down: string[]
  sticks: Record<string, [number, number]>
  early?: Record<string, number>
  /** Nobody holds this place this tick. A missing input means present and idle. */
  away?: true
  /** Still connected, but away while a device card is showing. */
  turned?: true
  commands?: Command[]
}
/** Per action, how many ticks ago its last press went down, and whether `takePress` has taken it. */
type Presses = Record<string, { age: number; taken: boolean }>
/** Indexed by player id, including places that are away. */
export type Inputs = PlayerInput[]

/**
 * Everything one running game owns (Service Locator): this tick's inputs and the last (Double Buffer, for
 * `wasPressed`), its ECS world, and what other packages keep per game, such as a renderer. The plain calls a game
 * makes (`isDown`, `addSprite`) read the context that is provided, so two games on one page never share any of it.
 */
export type Context = {
  now: Inputs
  before: Inputs
  seen: Inputs
  seenBefore: Inputs
  masked: string[][]
  /** Held commands awaiting recording, then the prefixes to skip on that one input. */
  pending: Map<number, Command[]>
  recorded?: { inputs: Inputs; counts: number[] }
  replaying?: true
  joined?: readonly number[]
  left?: readonly number[]
  /** Each player's presses, for `takePress`. Not part of the state: a new game and a load start them empty. */
  presses: Presses[]
  /**
   * Set by `checkpoint()` when the game reaches something worth keeping; read and cleared by `takeCheckpoint()`. Not
   * part of the state, so the hash and every replay are the same with or without it.
   */
  checkpoint: boolean
  /**
   * The slowest speed `slowMotion()` asked for since `takeSlowMotion()` last took it, or 1. A mark like `checkpoint`,
   * not part of the state.
   */
  slowMotion: number
  /** Made on first use: Koota allows only 16 worlds at once, so a context that never needs one never takes one. */
  readonly world: World
  /** What a package keeps per game, under a key it owns. */
  clearParts?(): void
  readonly parts: Map<symbol, unknown>
}

// What each context's world is, if it has made one; kept apart so `release` can give it back.
const worlds = new WeakMap<Context, { made(): World | undefined; drop(): void }>()

export const existingWorld = (own: Context) => worlds.get(own)?.made()

export function createContext(): Context {
  let world: World | undefined
  const made: Context = {
    now: [],
    before: [],
    seen: [],
    seenBefore: [],
    masked: [],
    pending: new Map(),
    presses: [],
    checkpoint: false,
    slowMotion: 1,
    get world() {
      world ??= createGameWorld()
      return world
    },
    parts: new Map(),
  }
  worlds.set(made, { made: () => world, drop: () => (world = undefined) })
  return made
}

// The context a game with no `provide` around it uses: one game on a page, a test, `tools play`.
let current: Context = createContext()

/** The context the plain calls read right now. */
export const context = (): Context => current

/**
 * What a package keeps per game under `key`, made by `make` the first time `target` asks. Typed here, so callers
 * need no cast.
 */
export function partOf<Value>(key: symbol, make: () => Value, target: Context = current): Value {
  if (!target.parts.has(key)) target.parts.set(key, make())
  return target.parts.get(key) as Value
}

/** Runs `work` with `next` as the context, then puts the last one back, even if `work` throws. */
export function provide<Value>(next: Context, work: () => Value): Value {
  const last = current
  current = next
  try {
    return work()
  } finally {
    current = last
  }
}

/** Starts the context over: no inputs, and an empty world. Every new game does this. */
export function reset(target: Context = current): void {
  try {
    target.clearParts?.()
  } finally {
    clearInputs(target)
    worlds.get(target)?.made()?.reset()
  }
}

export function clearInputs(target: Context) {
  target.now = []
  target.before = []
  target.pending.clear()
  delete target.recorded
  delete target.joined
  delete target.left
  target.seen = []
  target.seenBefore = []
  target.masked = []
  target.presses = []
  target.checkpoint = false
  target.slowMotion = 1
}

/** Gives the context's world back to Koota. Call it when a game that made its own context is done. */
export function release(target: Context): void {
  try {
    target.clearParts?.()
  } finally {
    const own = worlds.get(target)
    own?.made()?.destroy()
    own?.drop()
    target.parts.clear()
  }
}
