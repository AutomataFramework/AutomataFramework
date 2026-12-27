import { deepMap } from '@nanostores/deepmap'
import { atom, computed, map, type ReadableAtom } from 'nanostores'
import type { AtomStore, NestedData, NestedStore, ReadableStore, RecordStore } from '../engine/stores/types.ts'
import type { DeepReadonly } from '../content-set/snapshot.ts'
import type { PlainData, SharedKey, Simulation } from '../engine/types.ts'
import { validateData } from '../lib/validate.ts'
import { checking } from '../lib/development.ts'
import { storePaths } from './paths.ts'

type Source = SharedKey<ReadableStore<unknown>>
/** Extracts the value types of a list of stores. */
export type StoreValues<Sources extends readonly Source[]> = {
  [Index in keyof Sources]: Sources[Index] extends SharedKey<ReadableStore<infer Value>> ? DeepReadonly<Value> : never
}

const recipe = Symbol('store recipe')
type Recipe =
  | { kind: 'atom' | 'map' | 'nested'; initial: unknown }
  | { kind: 'computed'; sources: readonly Source[]; derive: (...values: unknown[]) => unknown }
export function recipeOf(key: SharedKey<unknown>): Recipe | undefined {
  return (key as { [recipe]?: Recipe })[recipe]
}

/**
 * Checks whether a shared key refers to a persisted store.
 * @param key - Shared key to inspect.
 */
export function isSavedStore(key: SharedKey<unknown>): boolean {
  return key.scope === 'saved' && !!recipeOf(key)
}

function savedKey<Name extends string>(name: Name, kind: 'atom' | 'map' | 'nested', starting: unknown) {
  validateData(starting, name)
  return Object.freeze({ name, scope: 'saved' as const, [recipe]: { kind, initial: structuredClone(starting) } })
}

/** Create a saved store whose value is replaced as a whole.
 * @param name - Unique key in the saved game.
 * @param starting - Initial plain data copied for each run.
 * @param _notPlainData - Leave this empty. TypeScript rejects non-plain data here.
 * @example `sharedAtom('lives', 3)`
 */
export function sharedAtom<const Name extends string, Value>(
  name: Name,
  starting: Value,
  ..._notPlainData: [Value] extends [PlainData<Value>] ? [] : [never]
): SharedKey<AtomStore<Value>, Name> {
  return savedKey(name, 'atom', starting)
}

/** Create a saved store whose top-level fields can change independently.
 * @param name - Unique key in the saved game.
 * @param starting - Initial fields copied for each run.
 * @example `sharedMap('previous', { x: 0, y: 0, z: 0 })`
 */
export function sharedMap<const Name extends string, Value extends object>(
  name: Name,
  starting: Value & PlainData<Value>,
): SharedKey<RecordStore<Value>, Name> {
  return savedKey(name, 'map', starting)
}

/** Create a saved store whose nested fields can change independently.
 * @param name - Key used to save and restore the store.
 * @param starting - Initial values copied for each simulation.
 * @example `sharedDeepMap('yard', { player: { x: 0, y: 0 } })`
 */
export function sharedDeepMap<const Name extends string, Value extends NestedData>(
  name: Name,
  starting: Value & PlainData<Value>,
): SharedKey<NestedStore<Value>, Name> {
  return savedKey(name, 'nested', starting)
}

/**
 * Creates a named store derived from other stores.
 * @param name - Shared store name.
 * @param sources - Stores to observe.
 * @param derive - Computes a value from the sources.
 */
export function sharedComputed<const Name extends string, const Sources extends readonly Source[], Value>(
  name: Name,
  sources: Sources,
  derive: (...values: StoreValues<Sources>) => Value,
): SharedKey<ReadableStore<Value>, Name> {
  return Object.freeze({ name, scope: 'cache', [recipe]: { kind: 'computed', sources: [...sources], derive } })
}

type Listener = (value: unknown) => void
type Writable = { value: unknown; set(value: unknown): void; setKey?(key: string, value: unknown): void }
type Live = { store: ReadableStore<unknown>; source: ReadableAtom<unknown>; reset?(saved: unknown): void }

export function gameStores(simulation: Simulation, insideSystem: () => boolean) {
  const paths = storePaths()
  const stores = new Map<string, Live>()
  const listeners = new Set<() => void>()
  let changed = false

  function readable(name: string, get: () => unknown) {
    function listen(listener: Listener) {
      if (checking && insideSystem())
        throw Error('Listen to "' + name + '" outside systems and observers. Use an event instead.')
      let last = get()
      const send = () => {
        const next = get()
        if (Object.is(next, last)) return
        const previous = last
        last = next
        if (typeof next === 'object' && JSON.stringify(previous) === JSON.stringify(next)) return
        listener(next)
      }
      listeners.add(send)
      return () => {
        listeners.delete(send)
      }
    }
    return {
      get,
      listen,
      subscribe(listener: Listener) {
        const stop = listen(listener)
        listener(get())
        return stop
      },
    }
  }

  function create(name: string, definition: Recipe, initial: unknown): Live {
    if (definition.kind === 'computed') {
      const inputs = definition.sources.map((key) => {
        simulation.shared(key)
        return stores.get(key.name)!.source
      })
      const source = computed(inputs, (...values) => paths.freeze(name, definition.derive(...values)))
      return { store: readable(name, source.get), source }
    }
    const source =
      definition.kind === 'atom'
        ? atom(initial)
        : definition.kind === 'map'
          ? map(initial as Record<string, unknown>)
          : deepMap(initial as NestedData)
    const data = source as Writable
    const get = () => data.value
    paths.record(name, initial)
    function change(before: unknown) {
      if (before === data.value) return
      paths.record(name, data.value)
      changed = true
    }
    function set(next: unknown) {
      const before = data.value
      data.set(next)
      change(before)
    }
    function setKey(key: string, next: unknown) {
      const before = data.value
      if (
        definition.kind === 'nested' &&
        !Array.isArray(before) &&
        !key.includes('.') &&
        !key.includes('[') &&
        key !== ''
      ) {
        const fields = before as Record<string, unknown>
        if (fields[key] === next) return
        const updated = { ...fields, [key]: next }
        if (next === undefined) delete updated[key]
        data.set(updated)
      } else data.setKey!(key, next)
      change(before)
    }
    const store = { ...readable(name, get), set, ...(data.setKey && { setKey }) }
    return { store, source, reset: set }
  }

  return {
    paths,
    byName: (name: string): ReadableStore<unknown> | undefined => stores.get(name)?.store,
    open(key: SharedKey<unknown>, definition: Recipe, saved: unknown, loading: boolean) {
      const value = definition.kind === 'computed' ? undefined : loading ? saved : structuredClone(definition.initial)
      const live = stores.get(key.name)
      if (live) {
        live.reset?.(value)
        return live.store
      }
      const store = create(key.name, definition, value)
      stores.set(key.name, store)
      return store.store
    },
    flush() {
      if (!changed) return
      changed = false
      for (const send of listeners) send()
    },
    clear() {
      stores.clear()
      listeners.clear()
    },
  }
}
