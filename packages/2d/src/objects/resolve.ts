import { closestNames, sceneFields, type ContentKind, type DeepReadonly, type Vector2D } from '@automataframework/core'
import type { Object2D, Scene2D } from './types.ts'

type Source = Readonly<Object2D>
type Scene = Pick<Scene2D, 'id' | 'objects' | 'prefabs'>

// Json is already deeply readonly. Mapping it a second time would recurse indefinitely.
export function sourceOf(scene: DeepReadonly<Scene2D>) {
  return scene as unknown as Scene
}
type Changes = Readonly<Record<string, unknown>>
export type Placed = Source & { position2D: Vector2D; rotation: number; scale: number; visible: boolean }

const { patch } = sceneFields

function expand(scene: Scene, changes: Changes, roots: readonly Source[]) {
  const objects = new Map<string, Source>()
  const overrides = new Map<string, unknown>()
  const active = new Set<string>()
  function visit(list: readonly Source[], prefix: string) {
    for (const source of list) {
      const id = prefix + source.id
      const saved = Object.hasOwn(changes, id) ? changes[id] : undefined
      const item = patch(source, patch(overrides.get(id), saved)) as Source
      overrides.delete(id)
      const parent = item.parent ? prefix + item.parent : prefix.slice(0, -1)
      objects.set(id, { ...item, id, ...(parent && { parent }) })
      const { prefab } = item
      if (!prefab) {
        if (item.overrides) throw Error('Add a prefab for the overrides on "' + id + '".')
        continue
      }
      const group = scene.prefabs && Object.hasOwn(scene.prefabs, prefab) ? scene.prefabs[prefab] : undefined
      if (!group || active.has(prefab)) throw Error('Missing or looping prefab "' + prefab + '" at "' + id + '".')
      for (const [path, change] of Object.entries(item.overrides ?? {})) {
        const key = id + '/' + path
        overrides.set(key, patch(change, overrides.get(key)))
      }
      active.add(prefab)
      visit(group.objects, id + '/')
      active.delete(prefab)
    }
  }
  visit(roots, '')
  for (const key of overrides.keys()) throw Error('Unknown override "' + key + '".')
  return objects
}

function offset(point: Vector2D, degrees: number, scale: number) {
  const radians = (degrees * Math.PI) / 180
  const cosine = Math.cos(radians) * scale,
    sine = Math.sin(radians) * scale
  return { x: point.x * cosine - point.y * sine, y: point.x * sine + point.y * cosine }
}

export function relativeTo(place: Vector2D, parent?: Placed) {
  if (!parent) return { ...place }
  return offset(
    { x: place.x - parent.position2D.x, y: place.y - parent.position2D.y },
    -parent.rotation,
    1 / parent.scale,
  )
}

export function resolve(scene: Scene, changes: Changes = {}, roots = scene.objects) {
  const sources = expand(scene, changes, roots)
  const placed = new Map<string, Placed>()
  const active = new Set<string>()
  function place(item: Source): Placed {
    const { id } = item
    const done = placed.get(id)
    if (done) return done
    if (active.has(id)) throw Error('Parent loop at "' + id + '".')
    active.add(id)
    const source = item.parent && sources.get(item.parent)
    if (item.parent && !source) throw Error(id + ' has no parent named "' + item.parent + '".')
    const parent = source ? place(source) : undefined
    const point = { x: item.position2D?.x ?? 0, y: item.position2D?.y ?? 0 }
    const delta = parent ? offset(point, parent.rotation, parent.scale) : point
    const plane = item.plane ?? parent?.plane
    if (item.scale === 0) throw Error('Give "' + id + '" a nonzero scale.')
    const world = {
      ...item,
      ...(plane && { plane }),
      position2D: parent ? { x: parent.position2D.x + delta.x, y: parent.position2D.y + delta.y } : point,
      rotation: (parent?.rotation ?? 0) + (item.rotation ?? 0),
      scale: (parent?.scale ?? 1) * (item.scale ?? 1),
      visible: (parent?.visible ?? true) && (item.visible ?? true),
    }
    active.delete(id)
    placed.set(id, world)
    return world
  }
  // Resolve forward parents without changing draw order.
  return Array.from(sources.values(), place)
}

export function named(scene: Scene, id: string, objects = resolve(scene)) {
  const found = objects.find((object) => object.id === id)
  if (found) return found
  const known = objects.map((object) => object.id)
  throw Error('The scene "' + scene.id + '" has nothing called "' + id + '".' + closestNames(id, known))
}

/** Copy the position of a named scene object.
 * @param scene - Loaded scene definition.
 * @param name - Object identifier in the scene.
 * @example `placeOf2D(scene, 'coin')`
 */
export function placeOf2D(scene: DeepReadonly<Scene2D>, name: string): Vector2D {
  return { ...named(sourceOf(scene), name).position2D }
}

export function checkObjects(scene: Scene2D, components: Record<string, ContentKind['schema']>) {
  const planes = new Set(scene.planes?.map((plane) => plane.id))
  function check(objects: typeof scene.objects) {
    for (const object of resolve(scene, {}, objects)) {
      if (object.plane && !planes.has(object.plane)) throw Error('Unknown plane "' + object.plane + '".')
      if (!object.id.includes('/')) continue
      for (const [name, value] of Object.entries(object.components ?? {})) {
        const schema = components[name]!
        if (!schema.safeParse(value).success) throw Error('Invalid "' + name + '" override on "' + object.id + '".')
      }
    }
  }
  check(scene.objects)
  for (const group of Object.values(scene.prefabs ?? {})) check(group.objects)
}
