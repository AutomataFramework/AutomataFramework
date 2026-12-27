import type { ContentPath } from '../fields/field.ts'
import { type Json, isObject } from '../lib/json.ts'
import { neighbourOf } from './apply.ts'
import { type Item, isNumbers, itemsOf, sameJson } from './place.ts'
import type { AtomicOp, ContentFiles } from './types.ts'

/** A list with more numbers than this changes cell by cell, so two people can paint in one block of tiles. */
const longList = 64
const isLong = (value: Json | undefined): value is readonly number[] => isNumbers(value) && value.length > longList
const holdsLong = (value: Json): boolean => isLong(value) || (isObject(value) && Object.values(value).some(holdsLong))

/** The indexes of the longest run of `places` that only goes up. The items of that run need no move. */
function rising(places: readonly number[]): ReadonlySet<number> {
  /** For each length, the index where the run with the lowest end stops. */
  const ends: number[] = []
  const previous: (number | undefined)[] = []
  for (const [index, place] of places.entries()) {
    let low = 0
    let high = ends.length
    while (low < high) {
      const middle = (low + high) >> 1
      if (places[ends[middle]!]! < place) low = middle + 1
      else high = middle
    }
    previous.push(ends[low - 1])
    ends[low] = index
  }
  const run = new Set<number>()
  for (let index = ends.at(-1); index !== undefined; index = previous[index]) run.add(index)
  return run
}

function changedItems(file: string, path: ContentPath, before: readonly Item[], after: readonly Item[]): AtomicOp[] {
  const ops: AtomicOp[] = []
  const wanted = new Map(after.map((item) => [item.id, item]))
  const old = new Map(before.map((item, place) => [item.id, { item, place }]))
  for (const value of before)
    if (!wanted.has(value.id)) {
      const step = { id: value.id }
      const left = before.filter(
        ({ id }) => id === value.id || wanted.has(id) || old.get(id)!.place > old.get(value.id)!.place,
      )
      ops.push({ op: 'remove', file, path: [...path, step], value, after: neighbourOf(left, value.id) })
    }
  let list = before.filter(({ id }) => wanted.has(id))
  for (const item of list) ops.push(...changes(file, [...path, { id: item.id }], item, wanted.get(item.id)!))
  const kept = after.filter(({ id }) => old.has(id))
  const still = new Set([...rising(kept.map(({ id }) => old.get(id)!.place))].map((index) => kept[index]!.id))
  let last: string | null = null
  for (const item of after) {
    const { id } = item
    if (!old.has(id)) ops.push({ op: 'insert', file, path, value: item, after: last })
    else if (!still.has(id)) ops.push({ op: 'move', file, path, id, from: neighbourOf(list, id), to: last })
    if (!still.has(id)) {
      list = list.filter((one) => one.id !== id)
      list.splice(last === null ? 0 : list.findIndex((one) => one.id === last) + 1, 0, item)
    }
    last = id
  }
  return ops
}

/** A new list gets its room first and is filled after that. Two people can then add the same one, and both keep their work. */
function added(file: string, path: ContentPath, value: Json): AtomicOp[] {
  const room = (to: Json): AtomicOp => ({ op: 'set', file, path, to })
  if (isLong(value)) {
    const zeros = value.map(() => 0)
    return [room(zeros), ...changes(file, path, zeros, value)]
  }
  if (itemsOf(value)?.length) return [room([]), ...changes(file, path, [], value)]
  return isObject(value) && holdsLong(value) ? [room({}), ...changes(file, path, {}, value)] : [room(value)]
}

function changes(file: string, path: ContentPath, before: Json, after: Json): AtomicOp[] {
  if (isObject(before) && isObject(after))
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].toSorted().flatMap((key): AtomicOp[] => {
      const [from, to] = [before, after].map((value) => (Object.hasOwn(value, key) ? (value[key] as Json) : undefined))
      if (from === undefined) return added(file, [...path, key], to!)
      return to === undefined
        ? [{ op: 'set', file, path: [...path, key], from }]
        : changes(file, [...path, key], from, to)
    })
  const items = itemsOf(before)
  const wanted = itemsOf(after)
  if (items && wanted) return changedItems(file, path, items, wanted)
  if (isLong(before) && isLong(after) && before.length === after.length) {
    const cells = after.flatMap((to, index) => (before[index] === to ? [] : [{ index, from: before[index]!, to }]))
    return cells.length ? [{ op: 'setCells', file, path, cells }] : []
  }
  return sameJson(before, after) ? [] : [{ op: 'set', file, path, from: before, to: after }]
}

/**
 * The least that turns `before` into `after`. Tools that write whole files use it, and so do changes made on disk.
 * @param before - Original file collection.
 * @param after - Desired file collection.
 */
export function diffFiles(before: ContentFiles, after: ContentFiles): AtomicOp[] {
  const gone = [...before.keys()].filter((file) => !after.has(file)).toSorted()
  const fresh = [...after.keys()].filter((file) => !before.has(file)).toSorted()
  const both = [...before.keys()].filter((file) => after.has(file)).toSorted()
  return [
    ...gone.map((file): AtomicOp => ({ op: 'deleteFile', file, value: before.get(file)! })),
    ...fresh.map((file): AtomicOp => ({ op: 'createFile', file, value: after.get(file)! })),
    ...both.flatMap((file) => changes(file, [], before.get(file)!, after.get(file)!)),
  ]
}
