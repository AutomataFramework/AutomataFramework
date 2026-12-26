import type { DeepMapStore } from '@nanostores/deepmap'
import type { DeepReadonly } from '../../content-set/snapshot.ts'

export type NestedData = Record<string, unknown> | unknown[]

export type ReadableStore<Value> = {
  get(): DeepReadonly<Value>
  listen(listener: (value: DeepReadonly<Value>) => void): () => void
  subscribe(listener: (value: DeepReadonly<Value>) => void): () => void
}
export type AtomStore<Value> = ReadableStore<Value> & { set(next: Value): void }
export type RecordStore<Value extends object> = AtomStore<Value> & {
  setKey<Key extends keyof Value>(key: Key, next: Value[Key]): void
}
export type NestedStore<Value extends NestedData> = AtomStore<Value> & Pick<DeepMapStore<Value>, 'setKey'>

export type Viewed<Value> = Value extends ReadableStore<infer Inner> ? ReadableStore<Inner> : DeepReadonly<Value>
