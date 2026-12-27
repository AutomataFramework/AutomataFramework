import type { Content } from '@automataframework/core'
import { compose, multiply, type Matrix4 } from '../geometry/matrix.ts'
import { fieldOrigins, patch } from '../prefabs/patch.ts'
import type { Prefab, Scene3D, SceneChange3D, SceneObject } from './schema.ts'

export function listedPrefabs({ manifest, files }: Content) {
  const prefabs = new Map<string, Prefab>()
  for (const { kind, id } of manifest.content) {
    if (kind !== 'prefab3D') continue
    const target = files[id] as Prefab | undefined
    if (Array.isArray(target?.objects)) prefabs.set(id, target)
  }
  return prefabs
}

/** Stores runtime changes by scene object path. */
export type SceneState3D = { scene: string; changes: Record<string, SceneChange3D> }
/**
 * Starts a scene with no object overrides.
 * @param file - Scene to open.
 */
export function openScene(file: Scene3D): SceneState3D {
  return { scene: file.id, changes: {} }
}
/**
 * Changes fields on an object in the open scene.
 * @param state - Scene overrides to update.
 * @param path - Object path.
 * @param fields - Fields to change.
 */
export function changeObject3D(state: SceneState3D, path: string, fields: SceneChange3D) {
  if (!/^[a-z][a-z0-9-]*(\/[a-z][a-z0-9-]*)*$/.test(path)) throw new Error('Invalid object path ' + path)
  state.changes[path] = patch(
    Object.hasOwn(state.changes, path) ? state.changes[path] : undefined,
    structuredClone(fields),
  ) as SceneChange3D
}
type ResolvedObject3D = SceneObject & {
  fields: ReturnType<typeof fieldOrigins>
  world: Matrix4
  visible: boolean
  tags: string[]
  position3D: NonNullable<SceneObject['position3D']>
  rotation3D: NonNullable<SceneObject['rotation3D']>
  scale3D: NonNullable<SceneObject['scale3D']>
}
/** Holds scene objects after expansion and overrides. */
export type ResolvedScene = {
  sortingLayers?: readonly string[]
  objects: ResolvedObject3D[]
  currentWorld?(path: string): Matrix4 | undefined
}
/**
 * Resolves a scene against content and saved changes.
 * @param file - Scene definition.
 * @param state - Runtime overrides.
 * @param files - Referenced content files.
 */
export function resolveScene(
  file: Scene3D,
  state?: SceneState3D,
  files: Readonly<Record<string, Prefab>> = {},
): ResolvedScene {
  if (state && state.scene !== file.id) throw new Error('Expected changes for ' + file.id)
  const objects: ResolvedObject3D[] = []
  const local = new Map(Object.entries(file.prefabs ?? {}))
  const activeGroups = new Set<SceneObject[]>()
  const overrides = new Map<string, SceneChange3D>()
  function expand(list: SceneObject[], prefix: string, inline: boolean) {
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
      compose(item.position3D, item.rotation3D, item.scale3D, item.world)
      if (parent) multiply(parent.world, item.world, item.world)
      done.add(item.id)
      active.delete(item.id)
    }
  }
}
