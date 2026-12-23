export function validateData(value: unknown, path = 'game', seen = new Map<object, string>()) {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    Number.isFinite(value)
  )
    return
  if (
    typeof value !== 'object' ||
    (!Array.isArray(value) &&
      Object.getPrototypeOf(value) !== Object.prototype &&
      Object.getPrototypeOf(value) !== null)
  )
    throw Error(`${path} is not plain data. Store finite numbers, strings, booleans, arrays or plain objects.`)
  if (seen.has(value)) throw Error(`${path} is the same object as ${seen.get(value)}. Store its name or its entity.`)
  seen.set(value, path)
  for (const [key, child] of Object.entries(value))
    validateData(child, Array.isArray(value) ? `${path}[${key}]` : `${path}.${key}`, seen)
}
