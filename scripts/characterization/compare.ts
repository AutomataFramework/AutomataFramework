import { isDeepStrictEqual } from 'node:util'

export function compare(path: string, expected: unknown, actual: unknown): void {
  if (isDeepStrictEqual(expected, actual)) return
  if (expected && actual && typeof expected === 'object' && typeof actual === 'object') {
    const keys = new Set([...Object.keys(expected), ...Object.keys(actual)])
    for (const key of keys) compare(path + '.' + key, Reflect.get(expected, key), Reflect.get(actual, key))
  }
  throw Error(path + ' differs. Expected ' + String(expected).slice(0, 100) + ', got ' + String(actual).slice(0, 100))
}
