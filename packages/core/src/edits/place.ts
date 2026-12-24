import type { ContentPath, ContentStep } from '../fields/field.ts'
import { type Json, isObject } from '../lib/json.ts'

export type Item = { readonly id: string; readonly [key: string]: Json }
export const isItem = (value: unknown): value is Item => isObject(value) && typeof value.id === 'string'
export const isId = (step: ContentStep | undefined): step is { readonly id: string } => typeof step === 'object'

/** The things of a list that a person can select. A list of plain values, or one with an id twice, has none. */
export function itemsOf(value: Json | undefined): readonly Item[] | undefined {
  if (!Array.isArray(value) || !value.every(isItem)) return undefined
  return new Set(value.map(({ id }) => id)).size === value.length ? value : undefined
}
export const isNumbers = (value: Json | undefined): value is readonly number[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'number')

const equal = (left: unknown, right: unknown) => left === right
/** Whether two values say the same. The order of keys says nothing. `same` compares two plain values. */
export function sameJson(left: Json | undefined, right: Json | undefined, same = equal): boolean {
  if (left === right && typeof left !== 'number') return true
  if (Array.isArray(left) && Array.isArray(right))
    return left.length === right.length && left.every((item, index) => sameJson(item, right[index], same))
  if (!isObject(left) || !isObject(right)) return same(left, right)
  const keys = Object.keys(left)
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.hasOwn(right, key) && sameJson(left[key] as Json, right[key] as Json, same))
  )
}

/** The key or index that a step leads to. Nothing when `holder` cannot have such a step, or has no such item. */
export function keyOf(holder: Json | undefined, step: ContentStep): string | number | undefined {
  if (typeof step === 'string') return isObject(holder) ? step : undefined
  if (!Array.isArray(holder)) return undefined
  const index = isId(step) ? holder.findIndex((item) => isItem(item) && item.id === step.id) : step
  return Number.isInteger(index) && index >= 0 && index < holder.length ? index : undefined
}

type Holder = Readonly<Record<string | number, Json>>

export function valueAt(root: Json | undefined, path: ContentPath): Json | undefined {
  let value = root
  for (const step of path) {
    const key = keyOf(value, step)
    if (key === undefined || !Object.hasOwn(value as Holder, key)) return undefined
    value = (value as Holder)[key]
  }
  return value
}

/** A copy with `to` at `path`, or without that key. What holds the last step must be there. */
export function withValue(root: Json, [step, ...rest]: ContentPath, to: Json | undefined): Json {
  if (step === undefined) return to as Json
  const key = keyOf(root, step)!
  const inner = rest.length ? withValue((root as Holder)[key]!, rest, to) : to
  if (Array.isArray(root)) return root.with(key as number, inner)
  const { [key]: _old, ...others } = root as Holder
  return inner === undefined ? others : { ...(root as Holder), [key]: inner }
}
