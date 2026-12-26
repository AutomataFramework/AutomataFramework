// Freezing a Map would still leave set, delete and clear available.
export function table<Value>(
  entries: readonly Value[],
  nameOf: (entry: Value) => string,
  label: string,
): ReadonlyMap<string, Value> {
  const map = new Map<string, Value>()
  for (const entry of entries) {
    const name = nameOf(entry)
    if (map.has(name)) throw Error(`Duplicate ${label} "${name}". Give one another name.`)
    map.set(name, entry)
  }
  const result: ReadonlyMap<string, Value> = {
    size: map.size,
    get: map.get.bind(map),
    has: map.has.bind(map),
    keys: map.keys.bind(map),
    values: map.values.bind(map),
    entries: map.entries.bind(map),
    [Symbol.iterator]: map[Symbol.iterator].bind(map),
    forEach(callback, receiver) {
      map.forEach((value, key) => callback.call(receiver, value, key, result))
    },
  }
  return Object.freeze(result)
}
