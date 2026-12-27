/// <reference lib="esnext.disposable" preserve="true" />
import type { z } from 'zod'
import type { HandBack } from '../view/shots.ts'
export type RuleOptions<RuleSubject = undefined> = {
  player?: number
  tick: number
  subject?: RuleSubject
  params?: Record<string, unknown>
  view?: Simulation | SimulationView
  mode?: 'best' | 'all'
}
export type RuleEvent<RuleSubject = undefined> = RuleOptions<RuleSubject> & { trigger: string; memory: RuleMemory }
export type ActionCall = {
  readonly rule?: RuleEvent<unknown>
  readonly player?: number
  readonly subject?: Subject
  readonly own: Record<string, number | boolean | string>
}
export type GameAction<Params = unknown> = {
  readonly name: string
  readonly label: string
  readonly help?: string
  readonly params: z.ZodType<Params>
  run(simulation: Simulation, params: Params, call: ActionCall): 'running' | 'done'
  finish?(simulation: Simulation, params: Params, call: ActionCall): void
}

type CameraDirector<Request = object> = {
  use(simulation: Simulation, run: string, request: Request): void
  release(simulation: Simulation, id: string, back?: Omit<HandBack, 'release'>): void
  blendTicks?(simulation: Simulation): number
}
import type { AssetServer } from '../assets/server.ts'
import type { ConfigurableTrait, Entity, QueryParameter, QueryResult, World } from 'koota'
import type { RendererOptions, PresentationFlag } from '../view/presentation.ts'
export type { RendererOptions, PresentationFlag } from '../view/presentation.ts'
import type { Place } from '../view/stage.ts'
import type { Vector2D } from '../numbers/vector-2d.ts'
import type { Vector3D } from '../numbers/vector-3d.ts'
import type { ContentKind } from '../kinds/kind.ts'
import type { Viewed } from './stores/types.ts'
import type { ContentSet, DeepReadonly } from '../content-set/snapshot.ts'
import type { ScheduleName, TickPhase } from '../schedule/compile.ts'
import type { LegacySystems } from '../schedule/system-groups.ts'
import type { RuleMemory, Start, State } from '../world/types.ts'
import type { NamedTrait } from '../world/traits.ts'
import type { RequiredTraits } from '../world/required-traits.ts'
import type { VersionStep } from '../world/versions.ts'
import type { Json } from '../lib/json.ts'
import type { TweenState } from '../numbers/tween-items.ts'
export type { Json, VersionStep }

export type PlainData<Value> = Value extends null | undefined | boolean | number | string
  ? Value
  : Value extends ((...parts: never[]) => unknown) | ReadonlyMap<unknown, unknown> | ReadonlySet<unknown> | Date
    ? never
    : { [Field in keyof Value]: PlainData<Value[Field]> }

declare const valueType: unique symbol
type Key<Value, Name extends string = string> = { readonly name: Name; readonly [valueType]?: Value }
export type SharedKey<Value, Name extends string = string> = Key<Value, Name> & { readonly scope: 'saved' | 'cache' }
export type RendererKey<Value> = Key<Value> & { readonly side: 'renderer' }
export type EffectKey<Item> = Key<Item> & { readonly keep: 'every' | 'latest' }
export type Registration = SharedKey<unknown> | RendererKey<unknown> | EffectKey<unknown>
export type SharedObject<Value> = {
  create(simulation: Simulation): Value
  /** Undefined keeps nothing, and the next load creates the value again. */
  save(value: Value): Json | undefined
  load(saved: Json, simulation: Simulation): Value
  stop?(value: Value): void
}
export type EventKey<Payload> = Key<Payload>
export type Observer<Payload> = {
  readonly event: EventKey<Payload>
  run(simulation: Simulation, payload: Payload, target: Entity | undefined): void
}
/** An entity, or a name: `player`, a path such as `yard.guard`, a `subjectName`, or a thing of a scene file. */
export type Subject = Entity | string
export type FoundSubject = {
  /** Equal for two names of one thing, also after a load. Compare subjects by it, never by their names. */
  readonly key: string
  /** Where it stands now. Pixels in 2D, metres in 3D. */
  readonly place: DeepReadonly<Place>
  readonly entity?: Entity
  /** Set when it is the thing of a player. */
  readonly player?: number | undefined
}
/** Who the word `player` means. A name is the thing of player 0. A function answers for each player. */
export type PlayerSubject = string | ((simulation: SimulationView, player: number) => Subject | undefined)
/** How a module finds the names that it knows, such as the things of a scene file. */
export type SubjectFinder = {
  find(simulation: SimulationView, name: string): FoundSubject | undefined
  place(simulation: Simulation, name: string, place: Place): void
}
/** Where, which way and how hard. */
export type Impact = {
  position2D?: Vector2D
  position3D?: Vector3D
  /** Which way the force went. */
  direction2D?: Vector2D
  direction3D?: Vector3D
  /** How hard, from 0 to 1. The default is 1. */
  strength?: number
  /** What was hit. */
  target?: Subject
  player?: number
}

export type InputFrame = {
  isDown(action: string, player?: number): boolean
  wasPressed(action: string, player?: number): boolean
  heldTicks(action: string, player?: number): number
  stick(name: string, player?: number): readonly [number, number]
}
export type SimulationState<GameState = unknown> = Omit<State<GameState>, 'world'> & {
  shared?: Record<string, Json>
  /** The running scenes, in the order they started. Absent while there are none. */
  scenes?: SceneState[]
  tweens?: TweenState
}
export type SceneState = {
  id: string
  scene: string
  /** The tick it started on. */
  since: number
  paused: boolean
  data?: Json
}
export type SceneDefinition = {
  readonly name: string
  start?(simulation: Simulation, data: Json | undefined): void
  /** Runs in the `update` phase while the scene is active and not paused. */
  update?(simulation: Simulation, scene: Readonly<SceneState>): void
  stop?(simulation: Simulation): void
}
type Reading = {
  readonly input: InputFrame
  readonly plan: EnginePlan
  /** Manifest and extension kinds already validated by the host. */
  content<Value>(kind: string, id: string): Value
  content<Value>(kind: ContentKind<Value>, id: string): DeepReadonly<Value>
  query<Terms extends QueryParameter[]>(...terms: Terms): QueryResult<Terms>
}
/** The running game that systems can update, including its state, entities, input and events. */
export type Simulation<GameState = unknown> = Reading & {
  readonly state: SimulationState<GameState>
  readonly game: GameState
  readonly entities: World
  shared<Value>(key: SharedKey<Value>): Value
  spawn(...traits: ConfigurableTrait[]): Entity
  trigger(event: EventKey<Impact>): void
  trigger<Payload>(event: EventKey<Payload>, payload: Payload, target?: Entity): void
  emit<Item>(effect: EffectKey<Item>, item: Item): void
  /** Ends this run and keeps the world for the next one. See `restartSimulation`. */
  shutdown(): void
  destroy(): void
  [Symbol.dispose](): void
}
/** The read-only view of a run that drawing systems use to prepare a frame. */
export type SimulationView<GameState = unknown> = Reading & {
  readonly state: DeepReadonly<SimulationState<GameState>>
  readonly game: DeepReadonly<GameState>
  shared<Value>(key: SharedKey<Value>): Viewed<Value>
}
/** The drawing context for a frame, including shared rendering resources and tick interpolation. */
export type Renderer = RendererOptions & {
  readonly plan: EnginePlan
  readonly tickProgress: number
  readonly milliseconds: number
  beforeTick(simulation: Simulation | SimulationView): void
  /** Use a stable copy function per transform. Only live sources can be sampled again between draws. */
  previous<Source extends object | string | number, Value>(
    source: Source,
    copy: (source: Source) => Value,
    identity?: object | string | number,
    sampling?: 'live' | 'frame',
    follow?: { value: object; replace(value: object): Source },
  ): Value | undefined
  readonly development: boolean
  shared<Value>(key: RendererKey<Value>): Value
  /** Forgets what this run showed. What is loaded stays for the next run. */
  shutdown(): void
  destroy(): void
  [Symbol.dispose](): void
}

export type StartSystem<GameState = unknown> = (simulation: Simulation<GameState>, options: Start) => void
export type TickSystem<GameState = unknown> = (simulation: Simulation<GameState>) => void
export type PrepareSystem<GameState = unknown> = (simulation: SimulationView<GameState>, renderer: Renderer) => void
export type DrawSystem = (renderer: Renderer) => void
export type GroupOptions = {
  phase?: TickPhase
  /** In a frame schedule, ['*'] includes every other group, even those added later. */
  before?: readonly string[]
  after?: readonly string[]
  when?(simulation: SimulationView): boolean
}
export type SystemGroup<System> = GroupOptions & { readonly name: string; readonly systems: readonly System[] }
export type SystemList<System> = readonly (System | SystemGroup<System>)[]
export type Systems<GameState = unknown> = LegacySystems<GameState, Simulation<GameState>> & {
  onStart?: SystemList<StartSystem<GameState>>
  onTick?: SystemList<TickSystem<GameState>>
  onPrepare?: SystemList<PrepareSystem<GameState>>
  onDraw?: SystemList<DrawSystem>
}
type MusicRequest = (simulation: Simulation, state: string, options: { fadeSeconds?: number; resume?: boolean }) => void
export type MonitorChannel = {
  id: string
  label: string
  type: 'graph' | 'table'
  unit?: import('../fields/field.ts').FieldUnit
}
/** A reusable part of a game that registers systems and resources and can open a renderer. */
export type Module = {
  readonly monitors?: readonly MonitorChannel[]
  readonly extensionPackage?: string
  readonly presentationFlags?: readonly PresentationFlag[]
  readonly audioQuality?: ((simulation: Simulation, name: string) => number | boolean) | undefined
  readonly requestMusic?: MusicRequest | undefined
  readonly camera2D?: CameraDirector | undefined
  readonly camera3D?: CameraDirector | undefined
  readonly offers?: {
    readonly nodes?: readonly string[]
    readonly shaders?: readonly string[]
    readonly components2D?: Readonly<Record<string, ContentKind['schema']>>
  }
  readonly name: string
  readonly needs?: readonly string[]
  /** Open after these modules when present. */
  readonly after?: readonly string[]
  build(engine: Engine): void
  load?(context: LoadContext): Promise<void>
  openRenderer?(renderer: Renderer): Promise<void>
}
export type LoadContext = {
  readonly assets: AssetServer
  read(path: string): Promise<Uint8Array>
  readonly signal: AbortSignal
}
export type Engine = {
  readonly components2D: Readonly<Record<string, ContentKind['schema']>>
  add(...modules: readonly Module[]): Engine
  systems<GameState = unknown>(systems: Pick<Systems<GameState>, ScheduleName>): Engine
  shared(...keys: readonly Registration[]): Engine
  traits(...traits: readonly NamedTrait[]): Engine
  observers(...observers: readonly Observer<unknown>[]): Engine
  player(subject: PlayerSubject): Engine
  actions(...actions: readonly GameAction[]): Engine
  subjects(...finders: readonly SubjectFinder[]): Engine
  kinds(...kinds: readonly ContentKind[]): Engine
  versions(...steps: readonly VersionStep[]): Engine
  /** Pass null when the host loads content with its own extensions after module registration. */
  build(options?: Partial<Pick<LoadContext, 'read' | 'signal'>> & { content?: ContentSet | null }): Promise<BuiltEngine>
}
export type BuiltEngine = { readonly plan: EnginePlan; readonly content: ContentSet }
export type EnginePlan = Pick<Module, 'camera2D' | 'camera3D' | 'requestMusic' | 'audioQuality'> & {
  readonly id: string
  readonly version: number
  readonly actions: ReadonlyMap<string, GameAction>
  hasStore(name: string): boolean
  readonly presentationFlags: readonly PresentationFlag[]
  readonly moduleNames: readonly string[]
  readonly order: Readonly<Record<ScheduleName, readonly string[]>>
  readonly kinds: ReadonlyMap<string, ContentKind>
  readonly traits: ReadonlyMap<string, NamedTrait>
  readonly requiredTraits: RequiredTraits
  /** The built-in events and those that an observer waits for. */
  readonly events: ReadonlyMap<string, EventKey<unknown>>
  readonly player?: PlayerSubject
  readonly subjects: readonly SubjectFinder[]
  readonly versions: readonly VersionStep[]
  readonly scenes: ReadonlyMap<string, SceneDefinition>
  destroy(): void
}
