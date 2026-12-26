import { isObject } from '../lib/json.ts'

/** Only the ids and thresholds of a quality or a range participate in play. */
export function contentMeaning(value: unknown): unknown {
  if (!isObject(value) || value.kind !== 'worldState' || !Array.isArray(value.qualities)) return value
  return {
    ...value,
    qualities: value.qualities.map((row) => {
      if (!isObject(row)) return row
      const { label: _label, names, ...quality } = row
      return Array.isArray(names) ? { ...quality, names: names.map(({ id, from }) => ({ id, from })) } : quality
    }),
  }
}
