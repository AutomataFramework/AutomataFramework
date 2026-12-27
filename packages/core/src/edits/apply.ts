import type { ContentPath } from '../fields/field.ts'
import type { Json } from '../lib/json.ts'
import { instanceEdit } from './instance.ts'
import { contentKey } from './key.ts'
import { type Item, isId, isItem, isNumbers, itemsOf, keyOf, sameJson, valueAt, withValue } from './place.ts'
import type { Applied, AtomicOp, Conflict, ContentFiles } from './types.ts'

type OpOf<Name extends AtomicOp['op']> = Extract<AtomicOp, { op: Name }>
type FileOp = OpOf<'createFile' | 'deleteFile' | 'renameFile'>
type Refusal = Omit<Conflict, 'index' | 'file'>
/** The new value and what was really done, or why not. */
type Change = { value: Json; op: AtomicOp } | Refusal

const refuse = (reason: Conflict['reason'], path: ContentPath, expected?: Json, found?: Json): Refusal => ({
  reason,
  path,
  ...(expected !== undefined && { expected }),
  ...(found !== undefined && { found }),
})

/** Writing an id gives an item a new name in paths. Nothing when the item would have no id, so nobody could find it. */
export function pathAfter(path: ContentPath, to: Json | undefined): ContentPath | undefined {
  if (isId(path.at(-1))) return isItem(to) ? [...path.slice(0, -1), { id: to.id }] : undefined
  if (path.at(-1) !== 'id' || !isId(path.at(-2))) return path
  return typeof to === 'string' ? [...path.slice(0, -2), { id: to }, 'id'] : undefined
}

function set(value: Json, op: OpOf<'set'>): Change {
  const { path, from, to } = op
  const last = path.at(-1)
  if (last !== undefined && keyOf(valueAt(value, path.slice(0, -1)), last) === undefined)
    return refuse('missing-target', path, from)
  const found = valueAt(value, path)
  if (!sameJson(found, from)) return refuse('stale-value', path, from, found)
  const next = pathAfter(path, to)
  // Only a key can go away. The places of a vector and the items of a list stay, and so does a whole file.
  if (!next || (to === undefined && typeof last !== 'string')) return refuse('invalid-result', path)
  const item = next.findLastIndex(isId) + 1
  const holder = valueAt(value, next.slice(0, item))
  if (holder !== undefined && holder !== valueAt(value, path.slice(0, item)))
    return refuse('duplicate-id', next.slice(0, item))
  return { value: withValue(value, path, to), op: found === undefined ? op : { ...op, from: found } }
}

/** The index right behind the item `after`. Nothing when it is not there. */
function placeAfter(items: readonly Item[], after: string | null): number | undefined {
  if (after === null) return 0
  const index = items.findIndex(({ id }) => id === after)
  return index < 0 ? undefined : index + 1
}
export const neighbourOf = (items: readonly Item[], id: string): string | null =>
  items[items.findIndex((item) => item.id === id) - 1]?.id ?? null

function insert(value: Json, op: OpOf<'insert'>): Change {
  const { path, value: item, after } = op
  const items = itemsOf(valueAt(value, path))
  if (!items) return refuse('missing-target', path)
  if (!isItem(item)) return refuse('invalid-result', path)
  const found = items.find(({ id }) => id === item.id)
  if (found) return refuse('duplicate-id', [...path, { id: item.id }], item, found)
  const place = placeAfter(items, after)
  if (place === undefined) return refuse('missing-neighbour', path, after)
  return { value: withValue(value, path, items.toSpliced(place, 0, item)), op }
}

function remove(value: Json, op: OpOf<'remove'>): Change {
  const { path, value: item } = op
  const step = path.at(-1)
  const list = path.slice(0, -1)
  const items = itemsOf(valueAt(value, list))
  const found = valueAt(value, path)
  if (!items || !isId(step) || found === undefined) return refuse('missing-target', path, item)
  if (!sameJson(found, item)) return refuse('stale-value', path, item, found)
  const others = items.filter(({ id }) => id !== step.id)
  // Another neighbour is no conflict. The real one is noted, so the undo puts the item back where it was.
  return { value: withValue(value, list, others), op: { ...op, value: found, after: neighbourOf(items, step.id) } }
}

function move(value: Json, op: OpOf<'move'>): Change {
  const { path, id, from, to } = op
  const items = itemsOf(valueAt(value, path))
  const item = items?.find((one) => one.id === id)
  if (!items || !item) return refuse('missing-target', [...path, { id }])
  const found = neighbourOf(items, id)
  if (found !== from) return refuse('stale-value', [...path, { id }], from, found)
  const others = items.filter((one) => one !== item)
  const place = placeAfter(others, to)
  if (place === undefined) return refuse('missing-neighbour', path, to)
  return { value: withValue(value, path, others.toSpliced(place, 0, item)), op }
}

function setCells(value: Json, op: OpOf<'setCells'>): Change {
  const { path, cells } = op
  const found = valueAt(value, path)
  if (!isNumbers(found)) return refuse('missing-target', path)
  const numbers = [...found]
  for (const { index, from, to } of cells) {
    if (keyOf(numbers, index) === undefined) return refuse('missing-target', [...path, index], from)
    if (numbers[index] !== from) return refuse('stale-value', [...path, index], from, numbers[index])
    numbers[index] = to
  }
  return { value: withValue(value, path, numbers), op }
}

function changeValue(value: Json, op: Exclude<AtomicOp, FileOp>): Change {
  switch (op.op) {
    case 'set':
      return set(value, instanceEdit(value, op))
    case 'insert':
      return insert(value, op)
    case 'remove':
      return remove(value, op)
    case 'move':
      return move(value, op)
    case 'setCells':
      return setCells(value, op)
  }
}

/** Some systems treat two names that differ only in capitals as one file. */
const folded = (key: string) => key.normalize('NFC').toLowerCase()

/** Writes one op into `files`. The answer says what it hit. */
function changeFiles(files: Map<string, Json>, op: AtomicOp): { op: AtomicOp } | Refusal {
  const { file } = op
  const value = files.get(file)
  const added = op.op === 'createFile' ? file : op.op === 'renameFile' ? op.to : undefined
  if (op.op !== 'createFile' && value === undefined) return refuse('missing-file', [])
  const taken = added !== undefined && [...files.keys()].find((key) => folded(key) === folded(added))
  if (taken) return refuse('file-exists', [], added, taken)
  switch (op.op) {
    case 'createFile':
      files.set(file, op.value)
      return { op }
    case 'deleteFile':
      if (!sameJson(value, op.value)) return refuse('stale-value', [], op.value, value)
      files.delete(file)
      return { op: { ...op, value: value! } }
    case 'renameFile':
      files.delete(file)
      files.set(op.to, value!)
      return { op }
  }
  const change = changeValue(value!, op)
  if ('value' in change) files.set(file, change.value)
  return change
}

/**
 * Applies one op to a copy. Nothing checks here that the result is valid: a transaction does that once, at its end.
 * @param files - Files to edit.
 * @param op - Atomic edit to apply.
 */
export function applyOp(files: ContentFiles, op: AtomicOp): Applied {
  const { file } = op
  const keys = op.op === 'renameFile' ? [file, op.to] : [file]
  const problems = keys.map(contentKey).flatMap((key) => (key.ok ? [] : key.problems))
  if (problems.length)
    return { ok: false, conflicts: [{ index: 0, reason: 'invalid-result', file, path: [], problems }] }
  const after = new Map(files)
  const change = changeFiles(after, op)
  if ('reason' in change) return { ok: false, conflicts: [{ index: 0, file, ...change }] }
  return { ok: true, files: after, changed: keys, ops: [change.op] }
}

/**
 * The op that takes `op` back.
 * @param op - Edit to reverse.
 */
export function invertOp(op: AtomicOp): AtomicOp {
  const { file } = op
  switch (op.op) {
    case 'set': {
      const { path, from, to } = op
      const back = pathAfter(path, to) ?? path
      return {
        op: 'set',
        file,
        path: back,
        ...(to !== undefined && { from: to }),
        ...(from !== undefined && { to: from }),
      }
    }
    case 'insert': {
      const { id } = op.value as Item
      return { ...op, op: 'remove', path: [...op.path, { id }] }
    }
    case 'remove':
      return { ...op, op: 'insert', path: op.path.slice(0, -1) }
    case 'move':
      return { ...op, from: op.to, to: op.from }
    case 'setCells':
      // The last cell first, because one op may paint a cell twice.
      return { ...op, cells: op.cells.toReversed().map(({ index, from, to }) => ({ index, from: to, to: from })) }
    case 'createFile':
      return { ...op, op: 'deleteFile' }
    case 'deleteFile':
      return { ...op, op: 'createFile' }
    case 'renameFile':
      return { ...op, file: op.to, to: file }
  }
}
