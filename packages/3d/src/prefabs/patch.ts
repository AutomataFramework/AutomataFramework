import type { SceneChange3D } from './objects.ts'

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// Lists are fields. A shorter replacement must not retain entries from the source.
export function patch(source: unknown, changes: unknown): unknown {
  if (changes === undefined) return source
  if (!record(source) || !record(changes)) return changes
  const entries = Object.entries(changes).filter(([, value]) => value !== undefined)
  return {
    ...source,
    ...Object.fromEntries(
      entries.map(([key, value]) => [key, patch(Object.hasOwn(source, key) ? source[key] : undefined, value)]),
    ),
  }
}

export function fieldOrigins(object: Record<string, unknown>, changes: SceneChange3D | undefined) {
  const fields: Record<string, 'inherited' | 'overridden'> = {}
  function visit(value: unknown, override: unknown, path: string) {
    if (!record(value)) {
      fields[path] = override === undefined ? 'inherited' : 'overridden'
      return
    }
    for (const [key, child] of Object.entries(value)) {
      const changed = record(override) && Object.hasOwn(override, key) ? override[key] : undefined
      visit(child, changed, path + '.' + key)
    }
  }
  for (const [key, value] of Object.entries(object)) {
    if (['id', 'parent', 'prefab', 'overrides'].includes(key)) continue
    visit(value, changes?.[key as keyof SceneChange3D], key)
  }
  return fields
}
