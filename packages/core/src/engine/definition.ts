import type { ContentKind } from '../kinds/kind.ts'
import type { ReadableStore } from './stores/types.ts'
import type { DeepReadonly } from '../content-set/snapshot.ts'
import type { Command } from '../world/host.ts'
import type { NamedTrait } from '../world/traits.ts'
import type { Start } from '../world/types.ts'
import type { Module, Observer, PlainData, PlayerSubject, SceneDefinition, SharedKey } from './types.ts'
import type { Simulation, SimulationView, Systems, VersionStep } from './types.ts'

/** Maps shared keys to the values exposed to a game. */
export type SharedThings<Keys extends readonly SharedKey<object>[]> = {
  [Key in Keys[number] as Key['name']]: Key extends SharedKey<ReadableStore<infer Inner>>
    ? DeepReadonly<Inner>
    : Key extends SharedKey<infer Value>
      ? Value
      : never
}

/** Selects the object-valued fields of game state. */
export type ObjectsOf<GameState> = {
  [Key in keyof GameState as GameState[Key] extends object ? Key : never]: GameState[Key]
}

/** Describes a game's modules, state and systems. */
export type GameDefinition<GameState = unknown> = {
  readonly id?: string
  readonly version?: number
  readonly modules?: readonly Module[]
  readonly shared?: readonly SharedKey<object>[]
  readonly player?: PlayerSubject
  readonly traits?: readonly NamedTrait[]
  readonly systems?: Systems<GameState>
  readonly observers?: readonly Observer<unknown>[]
  readonly kinds?: readonly ContentKind[]
  readonly versions?: readonly VersionStep[]
  readonly scenes?: readonly SceneDefinition[]
  start?(options: Start, simulation: Simulation): unknown
  update?(game: ObjectsOf<GameState>, simulation: Simulation<GameState>): void
  holds?(simulation: SimulationView<GameState>, player: number): boolean
  command?(simulation: Simulation<GameState>, command: Command, player: number): void
  canAutosave?(simulation: SimulationView<GameState>): boolean
  carry?(simulation: SimulationView<GameState>): unknown
  plus?(simulation: SimulationView<GameState>): unknown
  retry?(checkpoint: GameState, lost: DeepReadonly<GameState>): void
}
/** Describe one game and infer its saved state from the shared keys and start function.
 * @param definition - Modules, data and rules for each run.
 * @example `defineGame({ modules: [module2D()], shared: [yard] })`
 */
export function defineGame<const Keys extends readonly SharedKey<object>[] = readonly [], Started extends object = {}>(
  definition: {
    readonly shared?: Keys
    start?(options: Start, simulation: Simulation): Started & PlainData<Started>
  } & Omit<GameDefinition<NoInfer<SharedThings<Keys> & Started>>, 'shared' | 'start'>,
): GameDefinition<SharedThings<Keys> & Started> {
  return definition
}
