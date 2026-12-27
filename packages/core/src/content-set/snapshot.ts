import { contentMeaning } from './meaning.ts'
import { closestNames } from '../kinds/close-names.ts'
import { hashJson } from '../lib/hash-json.ts'
import type { ContentKind } from '../kinds/kind.ts'
import type { Json } from '../lib/json.ts'

type Primitive = string | number | bigint | boolean | symbol | null | undefined

// Json is already read-only. Mapping its recursive fields again exhausts the compiler on scenes.
type ReadonlyField<Value> = [Json, Value] extends [Value, Json] ? Value : DeepReadonly<Value>

/** Makes nested properties read-only. A branded primitive such as `ResourceUID` stays itself. */
export type DeepReadonly<Value> = Value extends Primitive
  ? Value
  : Value extends (...parts: never[]) => unknown
    ? Value
    : Value extends object
      ? { readonly [Key in keyof Value]: ReadonlyField<Value[Key]> }
      : Value

/** Provides typed content lookup for a revision and its hash. */
export type ContentSet = {
  readonly revision: number
  readonly hash: string
  get<Value>(kind: ContentKind<Value> | Pick<ContentKind, 'name'>, id: string): DeepReadonly<Value>
  ids(kind: ContentKind): readonly string[]
}

type Entry = { id: string; kind: string }
type Files = Record<string, unknown>

function freeze(value: unknown): void {
  if (value === null || typeof value !== 'object') return
  for (const child of Object.values(value)) freeze(child)
  Object.freeze(value)
}

export const origin = Symbol('file source')
export function snapshotOf(entries: readonly Entry[], files: Files, revision: number, source?: object) {
  const names = new Map<string, string>()
  const groups = new Map<string, string[]>()
  const values: Files = {}
  const hashes: Record<string, string> = {}
  for (const { kind, id } of entries) {
    if (!Object.hasOwn(files, id)) continue
    names.set(id, kind)
    const ids = groups.get(kind) ?? []
    ids.push(id)
    groups.set(kind, ids)
    freeze(files[id])
    values[id] = files[id]
    hashes[id] = hashJson([kind, contentMeaning(files[id])])
  }
  for (const ids of groups.values()) Object.freeze(ids)
  return Object.freeze({
    [origin]: source,
    revision,
    hash: hashJson(hashes),
    hashes: Object.freeze(hashes),
    files: Object.freeze(values),
    ids(kind: ContentKind) {
      return groups.get(kind.name) ?? Object.freeze([])
    },
    get<Value>(kind: ContentKind<Value> | Pick<ContentKind, 'name'>, id: string): DeepReadonly<Value> {
      if (names.get(id) !== kind.name)
        throw Error(`No ${kind.name} file "${id}" is loaded.` + closestNames(id, groups.get(kind.name) ?? []))
      return values[id] as DeepReadonly<Value>
    },
  })
}

export type Snapshot = ReturnType<typeof snapshotOf>

function hashesOf(content: ContentSet, kinds: readonly ContentKind[]): Readonly<Record<string, string>> {
  if ('hashes' in content) return (content as Snapshot).hashes
  return Object.fromEntries(
    kinds.flatMap((kind) =>
      content.ids(kind).map((id) => [id, hashJson([kind.name, contentMeaning(content.get(kind, id))])]),
    ),
  )
}

export function changedContent(current: ContentSet, next: ContentSet, kinds: Iterable<ContentKind>) {
  const registered = [...kinds]
  const before = hashesOf(current, registered)
  const after = hashesOf(next, registered)
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((id) => before[id] !== after[id])
}

/** The host publishes a complete set between ticks. The shell keeps its original files record across loads. */
export function swapContent(target: { current: Snapshot; files: Files }, next: Snapshot): readonly string[] {
  const changed = changedContent(target.current, next, [])
  for (const id of new Set([...Object.keys(target.current.hashes), ...Object.keys(next.hashes)])) {
    if (!Object.hasOwn(next.files, id)) delete target.files[id]
    else target.files[id] = next.files[id]
  }
  target.current = next
  return changed
}

export function validateContentSet(
  content: ContentSet,
  kinds: Iterable<ContentKind>,
  actions: Parameters<NonNullable<ContentKind['validateSet']>>[1],
) {
  for (const kind of kinds)
    kind.validateSet?.(
      content.ids(kind).map((id) => content.get(kind, id)),
      actions,
    )
}
