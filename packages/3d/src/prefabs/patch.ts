import { sceneFields } from '@automataframework/core'
import type { SceneChange3D } from './objects.ts'

export const { patch } = sceneFields
const { record } = sceneFields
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
