import type { ResourceUID } from '../fields/uid.ts'
import type { Sha256 } from '../edits/types.ts'
import { developmentReader } from './locate.ts'
import { assetDigest } from './digest.ts'
import { checking } from '../lib/development.ts'

declare const valueType: unique symbol
/** Tracks whether an asset is waiting, loading, ready or failed. */
export type AssetState = 'waiting' | 'loading' | 'ready' | 'failed'
/** Identifies an asset and carries its loaded value type. */
export type Handle<Value> = {
  readonly id: string
  readonly uid: ResourceUID | undefined
  readonly kind: string
  readonly sha256: Sha256 | undefined
  readonly [valueType]?: Value
}
/** Reports loaded assets and bytes against group totals. */
export type AssetProgress = {
  readonly group: string
  readonly loaded: number
  readonly total: number
  readonly bytesLoaded: number
  readonly bytesTotal: number | undefined
}
/** Decodes, measures and releases assets of a given kind. */
export type Loader<Value = unknown> = {
  readonly kind: string
  readonly extensions: readonly string[]
  read(bytes: Uint8Array, context: LoaderContext): Promise<Value>
  size?(value: Value): { bytes: number; gpuBytes: number }
  release?(value: Value): void
}
/** Lets an asset loader request dependencies and observe cancellation. */
export type LoaderContext = { load<Value>(id: string): Promise<Value>; readonly signal: AbortSignal }
/** Replaces each handle in a group with its loaded value. */
export type LoadedGroup<Group> = {
  readonly [Key in keyof Group]: Group[Key] extends Handle<infer Value> ? Value : never
}
/** Loads game assets, tracks progress and gives callers handles to the loaded values. */
export type AssetServer = {
  add(loader: Loader): void
  load<Value>(id: string): Handle<Value>
  locate(find: (uid: ResourceUID) => Promise<string | undefined>): void
  state(handle: Handle<unknown>): AssetState
  get<Value>(handle: Handle<Value>): Value
  ready<Value>(handle: Handle<Value>): Promise<Value>
  onProgress(listener: (progress: AssetProgress) => void): () => void
  loadGroup<Group extends Record<string, Handle<unknown>>>(name: string, group: Group): Promise<LoadedGroup<Group>>
  release(handle: Handle<unknown>): void
  destroy(): void
}

type File = {
  id: string
  path: string
  kind: string
  uid?: ResourceUID | undefined
  sha256?: string | undefined
  bytes?: number | undefined
}
type Options = {
  manifest?: { assets: readonly File[]; content?: readonly File[] }
  read(path: string, signal: AbortSignal): Promise<Uint8Array>
  development?: boolean
}
type Entry = {
  handle: Handle<unknown>
  controller: AbortController
  dependencies: Set<Entry>
  state: AssetState
  references: number
  bytes: number | undefined
  loader: Loader | undefined
  result: Promise<unknown>
  value?: unknown
}

function dependsOn(entry: Entry, target: Entry): boolean {
  return entry === target || [...entry.dependencies].some((child) => dependsOn(child, target))
}

async function decode(
  entry: Entry,
  path: string,
  {
    read,
    acquire,
    release,
  }: {
    read: (path: string, signal: AbortSignal, handle: Handle<unknown>) => Promise<Uint8Array>
    acquire: (id: string) => Entry
    release: AssetServer['release']
  },
) {
  const { signal } = entry.controller
  const { loader, handle } = entry
  async function dependency<Value>(id: string): Promise<Value> {
    signal.throwIfAborted()
    const child = acquire(id)
    if (dependsOn(child, entry)) {
      release(child.handle)
      throw Error('Circular asset dependency: ' + id)
    }
    if (entry.dependencies.has(child)) release(child.handle)
    entry.dependencies.add(child)
    return child.result as Promise<Value>
  }
  try {
    signal.throwIfAborted()
    entry.state = 'loading'
    const bytes = await read(path, signal, handle)
    signal.throwIfAborted()
    entry.bytes = bytes.byteLength
    const value = loader
      ? await loader.read(bytes, { signal, load: dependency })
      : path.endsWith('.json')
        ? (JSON.parse(new TextDecoder().decode(bytes)) as unknown)
        : bytes
    if (signal.aborted) loader?.release?.(value)
    signal.throwIfAborted()
    entry.value = value
    entry.state = 'ready'
    return value
  } catch (error) {
    entry.state = 'failed'
    for (const child of entry.dependencies) release(child.handle)
    entry.dependencies.clear()
    throw error
  }
}
async function loadGroup<Group extends Record<string, Handle<unknown>>>(
  group: string,
  handles: Group,
  {
    entryOf,
    listeners,
    release,
  }: {
    entryOf: (handle: Handle<unknown>) => Entry
    listeners: Set<(progress: AssetProgress) => void>
    release: AssetServer['release']
  },
) {
  const items = Object.entries(handles).map(([key, handle]) => ({ key, entry: entryOf(handle) }))
  const total = items.length
  const bytesTotal = items.every(({ entry }) => entry.bytes !== undefined)
    ? items.reduce((sum, { entry }) => sum + entry.bytes!, 0)
    : undefined
  let loaded = 0
  let bytesLoaded = 0
  let failed = false
  function report() {
    for (const listener of listeners) listener({ group, loaded, total, bytesLoaded, bytesTotal })
  }
  try {
    report()
    const pairs = await Promise.all(
      items.map(async ({ key, entry }) => {
        const value = await entry.result
        if (!failed) {
          loaded++
          bytesLoaded += entry.bytes!
          report()
        }
        return [key, value] as const
      }),
    )
    return Object.fromEntries(pairs) as LoadedGroup<Group>
  } catch (error) {
    failed = true
    for (const { entry } of items) release(entry.handle)
    throw error
  }
}

/** Each load owns one reference. A failed group gives its references back, including unfinished reads. */
export function createAssetServer({ read, manifest, development = checking }: Options): AssetServer {
  const files = new Map([...(manifest?.content ?? []), ...(manifest?.assets ?? [])].map((file) => [file.id, file]))
  const ids = new Map<string, string>()
  for (const file of files.values()) if (file.uid) ids.set(file.uid, file.id)
  const live =
    (import.meta as { env?: { MODE?: string } }).env?.MODE === 'production' ||
    (import.meta as { env?: { PROD?: boolean } }).env?.PROD ||
    !development
      ? undefined
      : developmentReader(read)
  const loaders = new Map<string, Loader>()
  const extensions = new Map<string, Loader>()
  const entries = new Map<string, Entry>()
  const listeners = new Set<(progress: AssetProgress) => void>()
  let destroyed = false

  function entryOf(handle: Handle<unknown>) {
    const entry = entries.get(handle.id)
    if (entry?.handle !== handle) throw Error('Unknown or released asset: ' + handle.id)
    return entry
  }
  function drop(entry: Entry) {
    if (!entries.delete(entry.handle.id)) return
    entry.controller.abort()
    if (entry.state === 'ready') entry.loader?.release?.(entry.value)
    for (const child of entry.dependencies) release(child.handle)
    entry.dependencies.clear()
  }
  function release(handle: Handle<unknown>) {
    const entry = entries.get(handle.id)
    if (entry?.handle === handle && --entry.references === 0) drop(entry)
  }
  function acquire(name: string): Entry {
    if (destroyed) throw Error('Asset server has been destroyed.')
    const id = ids.get(name) ?? name
    if (id.startsWith('uid://')) throw Error('Unknown asset: ' + id)
    const cached = entries.get(id)
    if (cached) {
      cached.references++
      return cached
    }
    const file = files.get(id)
    const path = file?.path ?? id
    const dot = path.lastIndexOf('.')
    const extension = dot > path.lastIndexOf('/') ? path.slice(dot + 1).toLowerCase() : ''
    const loader = (file && loaders.get(file.kind)) ?? extensions.get(extension)
    const handle = Object.freeze({
      id,
      kind: file?.kind ?? loader?.kind ?? 'bytes',
      uid: file?.uid,
      sha256: file?.sha256 as Sha256 | undefined,
    })
    const entry: Entry = {
      handle,
      loader,
      bytes: file?.bytes,
      controller: new AbortController(),
      dependencies: new Set(),
      state: 'waiting',
      references: 1,
      result: Promise.resolve().then(() => decode(entry, path, { read: live?.read ?? read, acquire, release })),
    }
    entries.set(id, entry)
    // A handle can be polled without ever awaiting ready().
    void entry.result.catch(() => {})
    return entry
  }

  return {
    locate: live?.locate ?? (() => {}),
    add(loader) {
      if (destroyed) throw Error('Asset server has been destroyed.')
      loaders.set(loader.kind, loader)
      for (const extension of loader.extensions) extensions.set(extension.replace(/^\./, '').toLowerCase(), loader)
    },
    load<Value>(id: string) {
      return acquire(id).handle as Handle<Value>
    },
    state: (handle) => entryOf(handle).state,
    get<Value>(handle: Handle<Value>) {
      const entry = entryOf(handle)
      if (entry.state !== 'ready') throw Error('Asset "' + handle.id + '" is not ready (' + entry.state + ').')
      return entry.value as Value
    },
    ready<Value>(handle: Handle<Value>) {
      return entryOf(handle).result as Promise<Value>
    },
    onProgress(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    loadGroup: (name, handles) => loadGroup(name, handles, { entryOf, listeners, release }),
    release,
    destroy() {
      destroyed = true
      listeners.clear()
      for (const entry of entries.values()) drop(entry)
      loaders.clear()
      extensions.clear()
    },
  }
}

/**
 * Checks the declared asset digest when development checks are enabled.
 * @param file - Asset ID and expected digest.
 * @param data - Loaded bytes or buffer source.
 * @param development - Whether to check the digest.
 */
export async function verifyAsset(
  file: { id: string; sha256?: string | undefined },
  data: Uint8Array | { arrayBuffer(): Promise<ArrayBuffer> },
  development = checking,
) {
  if (!development || !file.sha256) return
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(await data.arrayBuffer())
  if (assetDigest(bytes) !== file.sha256) throw Error('SHA-256 does not match ' + file.id)
}
