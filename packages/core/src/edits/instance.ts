import { isObject, type Json } from '../lib/json.ts'
import { isId, sameJson, valueAt } from './place.ts'
import type { AtomicOp } from './types.ts'

type SetField = Extract<AtomicOp, { op: 'set' }>

// Store the first added or last removed key so the inverse restores even the absence of an overrides record.
export function instanceEdit(value: Json, op: SetField): SetField {
  const { path, from, to } = op
  const list = path[0] === 'prefabs' ? 2 : 0
  if (path[list] !== 'objects') return op
  const step = path[list + 1]
  const split = isId(step) ? step.id.indexOf('/') : -1
  const instance = path.slice(0, list + 2)
  let rest = path.slice(list + 2)
  if (isId(step) && split > 0) {
    if (!rest.length || valueAt(value, instance) !== undefined) return op
    instance[list + 1] = { id: step.id.slice(0, split) }
    rest = ['overrides', step.id.slice(split + 1), ...rest]
  }
  // A literal storage path can be the inverse of a write into an existing empty record.
  if (split < 0 && to === undefined) return op
  if (rest[0] !== 'overrides' || typeof valueAt(value, [...instance, 'prefab']) !== 'string') return op
  const target = [...instance, ...rest]
  const direct = { ...op, path: target }
  if (!sameJson(valueAt(value, target), from)) return direct
  let next = to
  let previous = from
  while (target.length > instance.length + 1) {
    const key = target.at(-1)
    if (typeof key !== 'string') break
    const parent = valueAt(value, target.slice(0, -1))
    if (next !== undefined && parent === undefined) next = { [key]: next }
    else if (next === undefined && isObject(parent) && Object.keys(parent).length === 1 && Object.hasOwn(parent, key))
      previous = parent as Json
    else break
    target.pop()
  }
  return {
    op: 'set',
    file: op.file,
    path: target,
    ...(previous !== undefined && { from: previous }),
    ...(next !== undefined && { to: next }),
  }
}
