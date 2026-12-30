import type { Json } from '../lib/json.ts'
import type { World } from 'koota'
import { checking } from '../lib/development.ts'
import { checkOpenWorlds } from '../lib/open-worlds.ts'
import { stopAll } from '../lib/stop-all.ts'
import type { Vector2D } from '../numbers/vector-2d.ts'
import type { Vector3D } from '../numbers/vector-3d.ts'
import type { NamedTrait } from './traits.ts'
import type { Upgrades, VersionStep } from './versions.ts'
import { type WorldRules, createGameWorld, traitCheckOf, useWorldRules } from './world.ts'

/** Names a command and carries its arguments. */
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
/**
 * Finds the simulation host that owns a run state.
 * @param state - State created by the runtime.
 */
export function hostOf(state: object): SimulationHost {
  const own = (state as { [owner]?: SimulationHost })[owner]
  if (!own) throw Error('Start or restore the game before using its state.')
  return own
}

/** The parts of an engine plan that saving and restoring read. */
type SavedPlan = {
  hasStore?(name: string): boolean
  readonly id?: string
  readonly scenes?: ReadonlyMap<string, unknown>
  readonly traits: ReadonlyMap<string, NamedTrait>
  readonly kinds: ReadonlyMap<string, { readonly upgrades?: Upgrades }>
  readonly versions: readonly VersionStep[]
}
/** Where a view stands on the ground plane and where it looks, in degrees clockwise from north. */
export type Facing = { readonly position2D: Vector2D; readonly degrees: number }
/** Defines a listener's position and orientation in the plane. */
export type Listener2D = { position2D: Vector2D; width: number; facing?: number }
/** Defines a listener's position and axes in space. */
export type Listener3D = { position3D: Vector3D; forward3D: Vector3D; up3D: Vector3D; head?: boolean }
/** Records the outcome of testing a rule condition. */
export type ConditionTrace = {
  readonly id: string
  readonly passed: boolean
  readonly found?: Json
  readonly needed?: Json
  readonly of?: readonly ConditionTrace[]
}
/** Records the decisions made during a rule evaluation. */
export type RuleTrace = {
  readonly tick: number
  readonly rule: string
  readonly trigger: string
  readonly passed: boolean
  readonly conditions: readonly ConditionTrace[]
  readonly ran: 'then' | 'else' | 'nothing'
}
/** Identifies a rule activation. */
export type FiredRule = { tick: number; ruleId: string; trigger: string }
/** Collects timing measurements for scheduled systems. */
export type SystemTimes = { groups: Map<string, number>; sets: Map<string, number>; named: Map<string, number> }

/** Everything one running game owns outside its state. Two hosts on a page share nothing. */
export type SimulationHost = {
  /** What it is for, such as `save cards`. A list of open worlds shows it. */
  readonly name?: string | undefined
  /** Hosts that nobody else can reach. They are destroyed with this one. */
  readonly children: Set<SimulationHost>
  plan?: SavedPlan
  worldRules?: WorldRules | undefined
  flags?: Readonly<Record<string, boolean>>
  hitFlash: boolean
  motion: 0 | 1 | 2
  shakeStrength: number
  playerFieldOfView?: number
  headBob: boolean
  facing?: Facing
  listener2D?: Listener2D
  listener3D?: Listener3D
  rules: FiredRule[]
  traces: RuleTrace[]
  timing: { clock?: () => number; times: SystemTimes }
  [Symbol.dispose](): void
  destroy(): void
  loaded?: true
  now: Inputs
  before: Inputs
  seen: Inputs
  seenBefore: Inputs
  masked: string[][]
  frozenPresses: string[][]
  frozenCommands: { player: number; command: Command }[]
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

/**
 * Every tick reads the host, so its shape must stay fast in V8. A getter in an object literal, a `delete` and a field
 * added later would each slow every read. So this is a class, and an empty field holds undefined.
 */
class Host {
  readonly name: string | undefined
  readonly children = new Set<SimulationHost>()
  plan: SavedPlan | undefined = undefined
  worldRules: WorldRules | undefined = undefined
  hitFlash = true
  motion: SimulationHost['motion'] = 0
  shakeStrength = 1
  headBob = true
  facing: Facing | undefined = undefined
  listener2D: Listener2D | undefined = undefined
  listener3D: Listener3D | undefined = undefined
  rules: FiredRule[] = []
  traces: RuleTrace[] = []
  timing: SimulationHost['timing'] = { times: { groups: new Map(), sets: new Map(), named: new Map() } }
  loaded: true | undefined = undefined
  now: Inputs = []
  before: Inputs = []
  seen: Inputs = []
  seenBefore: Inputs = []
  masked: string[][] = []
  frozenPresses: string[][] = []
  frozenCommands: SimulationHost['frozenCommands'] = []
  pending = new Map<number, Command[]>()
  recorded: SimulationHost['recorded'] = undefined
  replaying: true | undefined = undefined
  joined: readonly number[] | undefined = undefined
  left: readonly number[] | undefined = undefined
  presses: Presses[] = []
  readonly parts = new Map<symbol, unknown>()
  /** The game that `step` runs, with its run. It belongs to the game runtime. */
  running: unknown = undefined
  /** Stops what the running game shares. Unset while it shares nothing. */
  stopShared: (() => void) | undefined = undefined
  /** Read here each tick, because the world itself is a slow proxy. */
  checkTraits: (() => void) | undefined = undefined
  private made: World | undefined = undefined
  readonly [slot] = { made: () => this.made, drop: () => (this.made = undefined) }

  constructor(name: string | undefined) {
    this.name = name
  }

  get world(): World {
    if (!this.made) {
      const own = this as SimulationHost
      if (checking) checkOpenWorlds((open) => hostName(attachedHost(open)), hostName(own))
      this.made = createGameWorld()
      this.checkTraits = traitCheckOf(this.made)
      bindHost(this.made, own)
      useWorldRules(this.made, this.worldRules)
    }
    return this.made
  }

  readonly destroy = () => {
    try {
      stopAll([
        () => this.stopShared?.(),
        ...[...this.children].toReversed().map((child) => () => child.destroy()),
        () => {
          const last = this.made
          this.made = undefined
          this.checkTraits = undefined
          last?.destroy()
        },
      ])
    } finally {
      this.parts.clear()
      this.running = undefined
    }
  };

  [Symbol.dispose]() {
    this.destroy()
  }
}

/** The host with the fields only core uses, and with the ones it may empty. */
export type InsideHost = Host

/**
 * `name` says what the host is for when too many worlds are open.
 * @param name - Name for the simulation host.
 */
export function createSimulationHost(name?: string): SimulationHost {
  return new Host(name) as SimulationHost
}

export function emptyHost(target: SimulationHost): void {
  try {
    ;(target as InsideHost).stopShared?.()
  } finally {
    clearInputs(target)
    setWorldRules(target)
    existingWorld(target)?.reset()
  }
}

/**
 * Forgets what tools and frames noted of the last run, and empties the hosts that belong to this one. Those stay
 * listed, because their owner may use them again. The clock of the times and the wish for less motion are no part of a
 * run, so they stay.
 */
export function forgetRun(target: SimulationHost): void {
  const { rules, timing, children } = target
  const fields = target as InsideHost
  rules.length = 0
  target.traces.length = 0
  for (const times of Object.values(timing.times)) times.clear()
  fields.facing = undefined
  fields.listener2D = undefined
  fields.listener3D = undefined
  stopAll([...children].toReversed().map((child) => () => child.destroy()))
}

export function clearInputs(target: SimulationHost, loaded = false) {
  const fields = target as InsideHost
  fields.loaded = loaded || undefined
  target.now = []
  target.before = []
  target.pending.clear()
  fields.recorded = undefined
  fields.joined = undefined
  fields.left = undefined
  target.seen = []
  target.seenBefore = []
  target.masked = []
  target.frozenPresses = []
  target.frozenCommands = []
  target.presses = []
}
