import { validateData } from '../lib/validate.ts'
import type { Entity } from 'koota'
import type { Subject, EffectKey, EventKey, Impact, Observer, PlainData } from './types.ts'
import type { Json, Renderer, RendererKey, SharedKey, SharedObject, Simulation } from './types.ts'

const definition = Symbol('shared definition')
type Factory<Owner, Value> = { create(owner: Owner): Value; stop?(value: Value): void }
type RendererFactory<Value> = Factory<Renderer, Value> & {
  /** A run is over and another may start. Forget what it showed and keep what is loaded. */
  shutdown?(value: Value): void
}
/** Give each run its own copy of a named object.
 * @param name - Unique key in the saved game.
 * @param starting - Plain data to clone at the start of a run.
 * @example `shared('score', { coins: 0 })`
 */
export function shared<const Name extends string, Value extends object>(
  name: Name,
  starting: Value & PlainData<Value>,
): SharedKey<Value, Name> {
  validateData(starting, name)
  const initial = structuredClone(starting)
  return saved<Value, Name>(name, {
    create: () => structuredClone(initial),
    save: (value) => value as Json,
    load: (value) => value as Value,
  })
}

function saved<Value, Name extends string>(name: Name, methods: SharedObject<Value>): SharedKey<Value, Name> {
  return Object.freeze({ name, scope: 'saved' as const, [definition]: Object.freeze({ ...methods }) })
}
/**
 * Defines a shared simulation object with save and load behaviour.
 * @param name - Key used to find the object.
 * @param methods - Lifecycle and persistence operations.
 */
export function sharedObject<const Name extends string, Value>(
  name: Name,
  methods: SharedObject<Value>,
): SharedKey<Value, Name> {
  return saved(name, methods)
}
/**
 * Defines a simulation cache that can be recreated.
 * @param name - Cache key.
 * @param methods - Creation and cleanup operations.
 */
export function sharedCache<const Name extends string, Value>(
  name: Name,
  methods: Factory<Simulation, Value>,
): SharedKey<Value, Name> {
  return Object.freeze({ name, scope: 'cache' as const, [definition]: Object.freeze({ ...methods }) })
}
/**
 * Defines a resource shared within one renderer.
 * @param name - Renderer resource key.
 * @param methods - Creation and cleanup operations.
 */
export function rendererShared<Value>(name: string, methods: RendererFactory<Value>): RendererKey<Value> {
  return Object.freeze({ name, side: 'renderer' as const, [definition]: Object.freeze({ ...methods }) })
}
export function methodsOf(key: SharedKey<unknown>): SharedObject<unknown>
export function methodsOf(key: RendererKey<unknown>): RendererFactory<unknown>
export function methodsOf(key: object) {
  return (key as { [definition]: unknown })[definition]
}
/** Define a queue of requests that the simulation emits for a consumer to read.
 * @param name - Effect name.
 * @param options - Keep every request or just the latest.
 * @example `effect<true>('switch look')`
 */
export function effect<Item>(name: string, options: { keep?: 'every' | 'latest' } = {}): EffectKey<Item> {
  return Object.freeze({ name, keep: options.keep ?? 'every' })
}
/** Define a typed event that a simulation can trigger and observers can handle.
 * @param name - Event name.
 * @example `event<number>('scored')`
 */
export function event<Payload>(name: string): EventKey<Payload> {
  return Object.freeze({ name })
}
/** Run a handler when the simulation triggers an event.
 * @param key - Event to listen for.
 * @param run - Receives the simulation and event payload.
 * @example `observe(Events.contentReloaded, placeThingsAgain)`
 */
export function observe<Payload>(key: EventKey<Payload>, run: Observer<Payload>['run']): Observer<Payload> {
  return Object.freeze({ event: key, run })
}
/** Identifies the entity, clip and marker that triggered an animation event. */
export type ClipMarker = { entity: Entity; clip: string; marker: string; name: string; data?: Json }
/** Identifies a subject visiting an effector. */
export type EffectorVisit = { effector: string; subject: Subject; player?: number }
/** The built-in events. A game declares its own with `event<Impact>('door-slam')`. */
export const Events = Object.freeze({
  effectorEntered: event<EffectorVisit>('effectorEntered'),
  effectorLeft: event<EffectorVisit>('effectorLeft'),
  interacted: event<{ target: string; option: string; subject: Subject; player?: number }>('interacted'),
  clipMarker2D: event<ClipMarker>('clipMarker2D'),
  clipMarker3D: event<ClipMarker>('clipMarker3D'),
  unavailable: event<{ figure: string; region: string; socket: string }>('unavailable'),
  lostContact: event<{ figure: string; region: string; socket: string; item: Entity }>('lostContact'),
  teleported: event<void>('teleported'),
  entityAdded: event<{ entity: Entity }>('entityAdded'),
  /** Its traits are gone by now, so the entity only says which one it was. */
  entityRemoved: event<{ entity: Entity }>('entityRemoved'),
  contentReloaded: event<{ ids: readonly string[] }>('contentReloaded'),
  sceneStarted: event<{ id: string; scene: string }>('sceneStarted'),
  sceneStopped: event<{ id: string; scene: string }>('sceneStopped'),
  tweenFinished: event<{ id: string }>('tweenFinished'),
  timelineMarker: event<{ id: string; marker: string }>('timelineMarker'),
  outcomeSet: event<{ outcome: 'win' | 'lose' }>('outcomeSet'),
  jump: event<Impact>('jump'),
  land: event<Impact>('land'),
  step: event<Impact>('step'),
  dash: event<Impact>('dash'),
  hit: event<Impact>('hit'),
  parry: event<Impact>('parry'),
  hurt: event<Impact>('hurt'),
  defeat: event<Impact>('defeat'),
  pickup: event<Impact>('pickup'),
})
