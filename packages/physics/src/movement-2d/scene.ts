import type { Scene2D, SceneFinder2D } from '@automataframework/2d'
import type { DeepReadonly, Simulation } from '@automataframework/core'
import type { PhysicsSource } from '../shared/snapshot.ts'
import { addFloatingCapsule2D } from './movement.ts'
import { characterController2D, movement2D } from '../world-2d/movement.ts'
import { liveWorld2D } from '../world-2d/world.ts'
import { readBody2D } from '../world-2d/settings.ts'
import { addBody2D, removeBody2D } from '../bodies-2d/bodies.ts'
import { addTilemapColliders2D } from '../bodies-2d/tiles.ts'

function sceneFinder(source: PhysicsSource) {
  if ('state' in source)
    return source.plan.subjects.find(
      (subject): subject is SceneFinder2D => 'scene2D' in subject && 'sceneObjects' in subject,
    )
}

export function activeScene(simulation: Simulation) {
  const finder = sceneFinder(simulation)
  if (finder) return simulation.content<DeepReadonly<Scene2D>>('scene2D', finder.scene2D)
}

/**
 * Creates physics bodies for objects in a 2D scene.
 * @param source - Physics world owner.
 * @param scene - Scene defining the bodies.
 */
export function addSceneBodies2D(source: PhysicsSource, scene: Readonly<Scene2D>): void
export function addSceneBodies2D(source: PhysicsSource, scene: DeepReadonly<Scene2D>): void
export function addSceneBodies2D(source: PhysicsSource, scene: Readonly<Scene2D> | DeepReadonly<Scene2D>) {
  const live = liveWorld2D(source)
  const previous = live.scene
  live.planes = scene.planes
  const next = new Map<string, string>()
  const finder = sceneFinder(source)
  // Json fields are already readonly. Avoid recursively mapping their values again.
  const objects =
    finder && 'state' in source
      ? finder.sceneObjects(source, scene as DeepReadonly<Scene2D>)
      : (scene as Readonly<Scene2D>).objects
  for (const object of objects) {
    const body = object.components?.body2D
    const component = object.components?.characterController2D
    if (!body && !component) continue
    if (body && component) throw Error('A character supplies its own body: ' + object.id)
    const file = component ? characterController2D.parse(component).movement : undefined
    const settings = component ? movement2D(file ? live.content('movement2D', file) : {}) : undefined
    const data = body ? readBody2D(body) : undefined
    const position = object.position2D ?? { x: 0, y: 0 }
    const record = JSON.stringify([position, object.rotation, data, settings])
    next.set(object.id, record)
    if (live.bodies.has(object.id)) {
      if (previous.get(object.id) === record) continue
      removeBody2D(source, object.id)
    }
    if (data) addBody2D(source, object.id, data, position, object.rotation)
    else {
      const capsule = addFloatingCapsule2D(source, object.id, position, settings)
      live.characters.set(object.id, capsule)
      if (file) live.movementFiles.set(object.id, file)
    }
  }
  for (const id of new Set([...previous.keys(), ...live.characters.keys()]))
    if (!next.has(id) && live.bodies.has(id)) removeBody2D(source, id)
  live.scene = next
  for (const id of live.maps)
    if (!scene.tilemaps?.includes(id) && live.bodies.has('tilemap:' + id)) removeBody2D(source, 'tilemap:' + id)
  live.maps = scene.tilemaps ?? []
  for (const id of live.maps) addTilemapColliders2D(source, id)
}
export function reloadScene(simulation: Simulation, { ids }: { ids: readonly string[] }) {
  const scene = activeScene(simulation)
  if (!scene) return
  if (ids.includes(scene.id) || [...liveWorld2D(simulation).movementFiles.values()].some((id) => ids.includes(id)))
    addSceneBodies2D(simulation, scene)
  else for (const map of scene.tilemaps ?? []) if (ids.includes(map)) addTilemapColliders2D(simulation, map)
}
