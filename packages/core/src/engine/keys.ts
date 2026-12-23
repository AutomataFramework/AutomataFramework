import { validateData } from './validate.ts'
import type {
  EffectKey,
  EventKey,
  Observer,
  PlainData,
  Json,
  Renderer,
  RendererKey,
  SharedKey,
  SharedObject,
  Simulation,
} from './types.ts'

const definition = Symbol('shared definition')
type Factory<Owner, Value> = { create(owner: Owner): Value; stop?(value: Value): void }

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
export function sharedObject<const Name extends string, Value>(
  name: Name,
  methods: SharedObject<Value>,
): SharedKey<Value, Name> {
  return saved(name, methods)
}
export function sharedCache<const Name extends string, Value>(
  name: Name,
  methods: Factory<Simulation, Value>,
): SharedKey<Value, Name> {
  return Object.freeze({ name, scope: 'cache' as const, [definition]: Object.freeze({ ...methods }) })
}
export function rendererShared<Value>(name: string, methods: Factory<Renderer, Value>): RendererKey<Value> {
  return Object.freeze({ name, side: 'renderer' as const, [definition]: Object.freeze({ ...methods }) })
}
export function methodsOf(key: SharedKey<unknown>): SharedObject<unknown>
export function methodsOf(key: RendererKey<unknown>): Factory<Renderer, unknown>
export function methodsOf(key: object) {
  return (key as { [definition]: unknown })[definition]
}

export function effect<Item>(name: string, options: { keep?: 'every' | 'latest' } = {}): EffectKey<Item> {
  return Object.freeze({ name, keep: options.keep ?? 'every' })
}
export function event<Payload>(name: string): EventKey<Payload> {
  return Object.freeze({ name })
}
export function observe<Payload>(key: EventKey<Payload>, run: Observer<Payload>['run']): Observer<Payload> {
  return Object.freeze({ event: key, run })
}
export const Events = Object.freeze({
  teleported: event<void>('teleported'),
  contentReloaded: event<{ ids: readonly string[] }>('contentReloaded'),
})
