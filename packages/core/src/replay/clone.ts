const fallback = Symbol('clone the whole graph')
type Runtime = { process?: { getBuiltinModule?(name: 'node:util'): { types: { isProxy(value: object): boolean } } } }
const isProxy = (globalThis as Runtime).process?.getBuiltinModule?.('node:util')?.types.isProxy

/** Copy small data trees. A single native clone keeps references across branches intact on fallback. */
export function cloneSnapshot<Value extends object>(source: Value): Value {
  const visited: object[] = []
  // Unmasked inputs occur twice in almost every memento, as both now and seen.
  let sharedInputs: unknown
  let inputs: object | undefined

  function copy(value: unknown): unknown {
    if (value === null || typeof value !== 'object')
      return typeof value === 'function' || typeof value === 'symbol' ? fallback : value
    if (value === sharedInputs && inputs) return inputs
    // Bound both the recursion depth and the cost of checking for repeats.
    if (visited.length >= 128 || visited.includes(value) || isProxy?.(value)) return fallback
    visited.push(value)
    const prototype = Object.getPrototypeOf(value)
    const array = Array.isArray(value)
    if (array ? prototype !== Array.prototype : prototype !== Object.prototype && prototype !== null) return fallback
    const result = (array ? [] : {}) as Record<string, unknown>
    for (const key of Object.keys(value)) {
      // Reading a getter here could call it twice if a later field needs the native clone.
      const field = Object.getOwnPropertyDescriptor(value, key)
      if (!field || !('value' in field) || key === '__proto__') return fallback
      if (value === source && key === 'now') sharedInputs = field.value
      const child = copy(field.value)
      if (child === fallback) return fallback
      result[key] = child
    }
    if (array && result.length !== value.length) result.length = value.length
    if (value === sharedInputs) inputs = result
    return result
  }

  const result = copy(source)
  return result === fallback ? structuredClone(source) : (result as Value)
}
