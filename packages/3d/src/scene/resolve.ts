import type { Content } from '@automataframework/core'
import { compose3D, multiply3D, type Matrix4 } from '../geometry/matrix.ts'
import { fieldOrigins, patch } from '../prefabs/patch.ts'
import type { Prefab3D, Scene3D, SceneChange3D, SceneObject3D } from './schema.ts'

export function listedPrefabs({ manifest, files }: Content) {
  const prefabs = new Map<string, Prefab3D>()
  for (const { kind, id } of manifest.content) {
    if (kind !== 'prefab3D') continue
    const target = files[id] as Prefab3D | undefined
    if (Array.isArray(target?.objects)) prefabs.set(id, target)
  }
  return prefabs
}

export type SceneState3D = { scene: string; changes: Record<string, SceneChange3D> }
export function openScene3D(file: Scene3D): SceneState3D {
  return { scene: file.id, changes: {} }
}
export function changeObject3D(state: SceneState3D, path: string, fields: SceneChange3D) {
  if (!/^[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)*$/.test(path)) throw new Error('Invalid object path ' + path)
  state.changes[path] = patch(
    Object.hasOwn(state.changes, path) ? state.changes[path] : undefined,
    structuredClone(fields),
  ) as SceneChange3D
}
type ResolvedObject3D = SceneObject3D & {
  fields: ReturnType<typeof fieldOrigins>
  world: Matrix4
  visible: boolean
  tags: string[]
  position3D: NonNullable<SceneObject3D['position3D']>
  rotation3D: NonNullable<SceneObject3D['rotation3D']>
  scale3D: NonNullable<SceneObject3D['scale3D']>
}
export type ResolvedScene3D = {
  sortingLayers?: readonly string[]
  objects: ResolvedObject3D[]
  currentWorld?(path: string): Matrix4 | undefined
}
export function resolveScene3D(
  file: Scene3D,
  state?: SceneState3D,
  files: Readonly<Record<string, Prefab3D>> = {},
): ResolvedScene3D {
  if (state && state.scene !== file.id) throw new Error('Expected changes for ' + file.id)
  const objects: ResolvedObject3D[] = []
  const local = new Map(Object.entries(file.prefabs ?? {}))
  const activeGroups = new Set<SceneObject3D[]>()
  const overrides = new Map<string, SceneChange3D>()
  function expand(list: SceneObject3D[], prefix: string, inline: boolean) {
    for (const source of list) {
      const id = prefix + source.id
      const saved = state && Object.hasOwn(state.changes, id) ? state.changes[id] : undefined
      const changes = patch(overrides.get(id), saved) as SceneChange3D | undefined
      overrides.delete(id)
      const parent = source.parent ? prefix + source.parent : prefix.slice(0, -1)
      const defaults = {
        ...source,
        id,
        ...(parent ? { parent } : {}),
        position3D: source.position3D ?? { x: 0, y: 0, z: 0 },
        rotation3D: source.rotation3D ?? { x: 0, y: 0, z: 0, w: 1 },
        scale3D: source.scale3D ?? { x: 1, y: 1, z: 1 },
        visible: source.visible ?? true,
        tags: source.tags ?? [],
      }
      const item = patch(defaults, changes) as typeof defaults
      objects.push({ ...item, fields: fieldOrigins(item, changes), world: new Float32Array(16) })
      if (!source.prefab) continue
      const nested = inline ? local.get(source.prefab) : undefined
      const group = nested ?? (Object.hasOwn(files, source.prefab) ? files[source.prefab] : undefined)
      if (!group || activeGroups.has(group.objects))
        throw new Error('Missing or looping prefab ' + source.prefab + ' at ' + id)
      activeGroups.add(group.objects)
      const paths = Object.keys(source.overrides ?? {})
      for (const path of paths) {
        const key = id + '/' + path
        overrides.set(key, patch(source.overrides![path], overrides.get(key)) as SceneChange3D)
      }
      expand(group.objects, id + '/', !!nested)
      activeGroups.delete(group.objects)
      for (const path of paths)
        if (overrides.has(id + '/' + path)) throw new Error('Unknown override ' + id + '/' + path)
    }
  }
  expand(file.objects, '', true)
  placeObjects(objects)
  return { objects, ...(file.sortingLayers && { sortingLayers: file.sortingLayers }) }
}

function placeObjects(objects: ResolvedObject3D[]) {
  const active = new Set<string>()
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
}
