import type { World } from 'koota'
import { checking } from '../lib/development.ts'
import { checkOpenWorlds } from '../lib/open-worlds.ts'
import { stopAll } from '../lib/stop-all.ts'
import type { MapStore } from 'nanostores'
import type { Vector2D } from '../numbers/vector-2d.ts'
import type { Vector3D } from '../numbers/vector-3d.ts'
import type { NamedTrait } from './traits.ts'
import type { Upgrades, VersionStep } from './versions.ts'
import { type WorldRules, createGameWorld, useWorldRules } from './world.ts'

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

const slot = Symbol('lazy world')
const owner = Symbol('simulation host')
export function bindHost(state: object, own: SimulationHost) {
  Object.defineProperty(state, owner, { value: own, configurable: true })
}
export function attachedHost(state: object) {
  return (state as { [owner]?: SimulationHost })[owner]
}
export function hostOf(state: object): SimulationHost {
  const own = attachedHost(state)
  if (!own) throw Error('Start or restore the game before using its state.')
  return own
}

/** The parts of an engine plan that saving and restoring read. */
type SavedPlan = {
  readonly id?: string
  readonly scenes?: ReadonlyMap<string, unknown>
  readonly traits: ReadonlyMap<string, NamedTrait>
  readonly kinds: ReadonlyMap<string, { readonly upgrades?: Upgrades }>
  readonly versions: readonly VersionStep[]
}
export type Listener2D = { position2D: Vector2D; width: number; facing?: number }
export type Listener3D = { position3D: Vector3D; forward3D: Vector3D; up3D: Vector3D }
export type FiredRule = { tick: number; ruleId: string; trigger: string }
export type SystemTimes = { groups: Map<string, number>; sets: Map<string, number>; named: Map<string, number> }

/** Everything one running game owns outside its state. Two hosts on a page share nothing. */
export type SimulationHost = {
  /** What it is for, such as `save cards`. A list of open worlds shows it. */
  readonly name?: string | undefined
  /** Hosts that nobody else can reach. They are destroyed with this one. */
  readonly children: Set<SimulationHost>
  plan?: SavedPlan
  worldRules?: WorldRules | undefined
  motion: 0 | 1 | 2
  listener2D?: Listener2D
  listener3D?: Listener3D
  rules: FiredRule[]
  timing: { clock?: () => number; times: SystemTimes }
  store?: MapStore<Record<string, unknown>>
  [Symbol.dispose](): void
  destroy(): void
  loaded?: true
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
  readonly [slot]: { made(): World | undefined; drop(): void }
  /** Made on first use: Koota allows only 16 worlds at once, so a host that never needs one never takes one. */
  readonly world: World
  /** What a package keeps per game, under a key it owns. */
  clearParts?(): void
  readonly parts: Map<symbol, unknown>
}

export const existingWorld = (own: SimulationHost) => own[slot].made()

/** Applies now, or when the game first uses its world. */
export function setWorldRules(own: SimulationHost, rules?: WorldRules) {
  own.worldRules = rules
  const world = existingWorld(own)
  if (world) useWorldRules(world, rules)
}

function hostName(own?: SimulationHost): string {
  const names = [own?.plan?.id && `"${own.plan.id}"`, own?.name && `(${own.name})`].filter(Boolean)
  return names.join(' ') || 'a world with no name'
}

/** `name` says what the host is for when too many worlds are open. */
export function createSimulationHost(name?: string): SimulationHost {
  let world: World | undefined
  const made: SimulationHost = {
    name,
    children: new Set(),
    motion: 0,
    rules: [],
    timing: { times: { groups: new Map(), sets: new Map(), named: new Map() } },
    [Symbol.dispose]() {
      made.destroy()
    },
    destroy() {
      try {
        stopAll([
          () => made.clearParts?.(),
          ...[...made.children].toReversed().map((child) => () => child.destroy()),
          () => {
            const last = world
            world = undefined
            last?.destroy()
          },
        ])
      } finally {
        made.parts.clear()
      }
    },
    now: [],
    before: [],
    seen: [],
    seenBefore: [],
    masked: [],
    pending: new Map(),
    presses: [],
    [slot]: { made: () => world, drop: () => (world = undefined) },
    get world() {
      if (!world) {
        if (checking) checkOpenWorlds((open) => hostName(attachedHost(open)), hostName(made))
        world = createGameWorld()
        bindHost(world, made)
        useWorldRules(world, made.worldRules)
      }
      return world
    },
    parts: new Map(),
  }
  return made
}

export function emptyHost(target: SimulationHost): void {
  try {
    target.clearParts?.()
  } finally {
    clearInputs(target)
    setWorldRules(target)
    existingWorld(target)?.reset()
  }
}

export function clearInputs(target: SimulationHost, loaded = false) {
  if (loaded) target.loaded = true
  else delete target.loaded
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
}
