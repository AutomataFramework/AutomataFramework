import type { Entity } from 'koota'
import type { ZodType } from 'zod'
import type { ContentKind } from '../content-set/registry.ts'
import type { DeepReadonly } from '../content-set/snapshot.ts'
import type { Command } from '../world/context.ts'
import type { NamedTrait } from '../world/traits.ts'
import type { Start } from '../world/types.ts'
import type {
  Json,
  Module,
  Observer,
  PlainData,
  SharedKey,
  Simulation,
  SimulationView,
  Systems,
  VersionStep,
} from './types.ts'

export type SharedThings<Keys extends readonly SharedKey<object>[]> = {
  [Key in Keys[number] as Key['name']]: Key extends SharedKey<infer Value> ? Value : never
}

export type ObjectsOf<GameState> = {
  [Key in keyof GameState as GameState[Key] extends object ? Key : never]: GameState[Key]
}

type Subject = Entity | string
type ActionCall = {
  readonly player?: number
  readonly subject?: Subject
  readonly own: Record<string, number | boolean | string>
}
type GameAction = {
  readonly name: string
  readonly label: string
  readonly help?: string
  readonly params: ZodType
  run(simulation: Simulation, params: unknown, call: ActionCall): 'running' | 'done'
  finish?(simulation: Simulation, params: unknown, call: ActionCall): void
}
type SceneDefinition = {
  readonly name: string
  start?(simulation: Simulation, data: Json | undefined): void
  update?(
    simulation: Simulation,
    scene: DeepReadonly<{ id: string; scene: string; since: number; paused: boolean; data?: Json }>,
  ): void
  stop?(simulation: Simulation): void
}

export type GameDefinition<GameState = unknown> = {
  readonly id?: string
  readonly version?: number
  readonly modules?: readonly Module[]
  readonly shared?: readonly SharedKey<object>[]
  readonly player?: string | ((simulation: SimulationView, player: number) => Subject | undefined)
  readonly traits?: readonly NamedTrait[]
  readonly systems?: Systems<GameState>
  readonly observers?: readonly Observer<unknown>[]
  readonly actions?: readonly GameAction[]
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

export function defineGame<const Keys extends readonly SharedKey<object>[] = readonly [], Started extends object = {}>(
  definition: {
    readonly shared?: Keys
    start?(options: Start, simulation: Simulation): Started & PlainData<Started>
  } & Omit<GameDefinition<NoInfer<SharedThings<Keys> & Started>>, 'shared' | 'start'>,
): GameDefinition<SharedThings<Keys> & Started> {
  return definition
}
