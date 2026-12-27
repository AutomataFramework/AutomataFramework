import type { DeepMapStore } from '@nanostores/deepmap'
import type { DeepReadonly } from '../../content-set/snapshot.ts'

/** Describes data held in a nested store. */
export type NestedData = Record<string, unknown> | unknown[]

/** Exposes a store's value for reading. */
export type ReadableStore<Value> = {
  get(): DeepReadonly<Value>
  listen(listener: (value: DeepReadonly<Value>) => void): () => void
  subscribe(listener: (value: DeepReadonly<Value>) => void): () => void
}
/** Stores an individually replaceable value. */
export type AtomStore<Value> = ReadableStore<Value> & { set(next: Value): void }
/** Stores values under a set of keys. */
export type RecordStore<Value extends object> = AtomStore<Value> & {
  setKey<Key extends keyof Value>(key: Key, next: Value[Key]): void
}
/** Supports changes within nested data. */
export type NestedStore<Value extends NestedData> = AtomStore<Value> & Pick<DeepMapStore<Value>, 'setKey'>

/** Exposes a store or plain data through a read-only view. */
export type Viewed<Value> = Value extends ReadableStore<infer Inner> ? ReadableStore<Inner> : DeepReadonly<Value>
