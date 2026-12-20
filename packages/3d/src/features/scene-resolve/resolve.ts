import { compose3D, multiply3D, type Matrix4 } from '../maths/matrix.ts'
import type { Scene3D, SceneChange3D, SceneObject3D } from '../scene-schema/schema.ts'

export type SceneState3D = { scene: string; changes: Record<string, SceneChange3D> }
export function openScene3D(file: Scene3D): SceneState3D {
  return { scene: file.id, changes: {} }
}
export function changeObject3D(state: SceneState3D, path: string, fields: SceneChange3D) {
  if (!/^[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)*$/.test(path)) throw new Error('Invalid object path ' + path)
  state.changes[path] = { ...state.changes[path], ...structuredClone(fields) }
}
type ResolvedObject3D = SceneObject3D & {
  world: Matrix4
  visible: boolean
  tags: string[]
  position3D: NonNullable<SceneObject3D['position3D']>
  rotation3D: NonNullable<SceneObject3D['rotation3D']>
  scale3D: NonNullable<SceneObject3D['scale3D']>
}
export type ResolvedScene3D = { objects: ResolvedObject3D[] }
export function resolveScene3D(file: Scene3D, state?: SceneState3D): ResolvedScene3D {
  if (state && state.scene !== file.id) throw new Error('Expected changes for ' + file.id)
  const objects: ResolvedObject3D[] = []
  const prefabs = new Map(Object.entries(file.prefabs ?? {}))
  const active = new Set<string>()
  function expand(list: SceneObject3D[], prefix: string, overrides: Map<string, SceneChange3D>) {
    for (const source of list) {
      const id = prefix + source.id
      const item = {
        ...source,
        ...overrides.get(id),
        ...(state && Object.hasOwn(state.changes, id) ? state.changes[id] : {}),
        id,
      }
      overrides.delete(id)
      const parent = source.parent ? prefix + source.parent : prefix.slice(0, -1)
      objects.push({
        ...item,
        ...(parent ? { parent } : {}),
        position3D: item.position3D ?? { x: 0, y: 0, z: 0 },
        rotation3D: item.rotation3D ?? { x: 0, y: 0, z: 0, w: 1 },
        scale3D: item.scale3D ?? { x: 1, y: 1, z: 1 },
        visible: item.visible ?? true,
        tags: item.tags ?? [],
        world: new Float32Array(16),
      })
      if (!source.prefab) continue
      const group = prefabs.get(source.prefab)
      if (!group || active.has(source.prefab))
        throw new Error('Missing or looping prefab ' + source.prefab + ' at ' + id)
      active.add(source.prefab)
      const paths = Object.keys(source.overrides ?? {})
      for (const path of paths) {
        const key = id + '/' + path
        overrides.set(key, { ...source.overrides![path], ...overrides.get(key) })
      }
      expand(group.objects, id + '/', overrides)
      active.delete(source.prefab)
      for (const path of paths)
        if (overrides.has(id + '/' + path)) throw new Error('Unknown override ' + id + '/' + path)
    }
  }
  expand(file.objects, '', new Map())
  const byId = new Map(objects.map((object) => [object.id, object]))
  const done = new Set<string>()
  for (const object of objects) {
    const chain: ResolvedObject3D[] = []
    let current: ResolvedObject3D | undefined = object
    while (current && !done.has(current.id)) {
      if (active.has(current.id)) throw new Error('Parent loop at ' + current.id + ' and ' + current.parent)
      active.add(current.id)
      chain.push(current)
      if (!current.parent) break
      const parent = byId.get(current.parent)
      if (!parent) throw new Error(current.id + ' has no parent named ' + current.parent)
      current = parent
    }
    for (const item of chain.toReversed()) {
      const parent = item.parent ? byId.get(item.parent) : undefined
      compose3D(item.position3D, item.rotation3D, item.scale3D, item.world)
      if (parent) multiply3D(parent.world, item.world, item.world)
      done.add(item.id)
      active.delete(item.id)
    }
  }
  return { objects }
}
