import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'

export function compare(path: string, expected: unknown, actual: unknown): void {
  if (isDeepStrictEqual(expected, actual)) return
  if (expected && actual && typeof expected === 'object' && typeof actual === 'object') {
    const keys = new Set([...Object.keys(expected), ...Object.keys(actual)])
    for (const key of keys) compare(path + '.' + key, Reflect.get(expected, key), Reflect.get(actual, key))
  }
  throw Error(path + ' differs. Expected ' + String(expected).slice(0, 100) + ', got ' + String(actual).slice(0, 100))
}

const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')

/** Bind a platform capture to the complete original record, including its render passes. */
export function compareFrame(
  path: string,
  expected: unknown,
  actual: unknown,
  host?: { reference: string; measured: string },
) {
  if (!host || actual === undefined) return compare(path, expected, actual)
  compare(path + '.reference', host.reference, digest(expected))
  compare(path + '.measured', host.measured, digest(actual))
}

/** The new capture replaces the historical picture and its host-specific comparison. */
export function compareCardFrame(path: string, prior: string, entry: Record<string, unknown>, actual: unknown) {
  const { status, unit, replaces, ...frame } = entry
  compare(path + '.status', 'provisional', status)
  compare(path + '.unit', 'M4A.1m', unit)
  compare(path + '.replaces', prior, replaces)
  compareFrame(path, frame, actual)
}
