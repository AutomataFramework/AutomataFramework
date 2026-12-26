import type { Object2D, Scene2D, SceneFinder2D } from '@automataframework/2d'
import type { DeepReadonly, Simulation } from '@automataframework/core'
import type { PhysicsSource } from '../shared/snapshot.ts'
import { liveWorld2D } from '../world-2d/world.ts'
import { readBody2D } from '../world-2d/settings.ts'
import { addBody2D, removeBody2D } from './bodies.ts'
import { addTilemapColliders2D } from './tiles.ts'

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

export function addSceneBodies2D(source: PhysicsSource, scene: DeepReadonly<Scene2D>) {
  const live = liveWorld2D(source)
  const previous = live.scene
  live.planes = scene.planes
  const next = new Map<string, string>()
  const finder = sceneFinder(source)
  // Json fields are already readonly. Avoid recursively mapping their values again.
  const objects =
    finder && 'state' in source ? finder.sceneObjects(source, scene) : (scene.objects as unknown as readonly Object2D[])
  for (const object of objects) {
    const body = object.components?.body2D
    if (!body) continue
    const data = readBody2D(body)
    const position = object.position2D ?? { x: 0, y: 0 }
    const record = JSON.stringify([position, object.rotation, data])
    next.set(object.id, record)
    if (live.bodies.has(object.id)) {
      if (previous.get(object.id) === record) continue
      removeBody2D(source, object.id)
    }
    addBody2D(source, object.id, data, position, object.rotation)
  }
  for (const id of previous.keys()) if (!next.has(id) && live.bodies.has(id)) removeBody2D(source, id)
  live.scene = next
  for (const id of live.maps)
    if (!scene.tilemaps?.includes(id) && live.bodies.has('tilemap:' + id)) removeBody2D(source, 'tilemap:' + id)
  live.maps = scene.tilemaps ?? []
  for (const id of live.maps) addTilemapColliders2D(source, id)
}
export function reloadScene(simulation: Simulation, { ids }: { ids: readonly string[] }) {
  const scene = activeScene(simulation)
  if (!scene) return
  if (ids.includes(scene.id)) addSceneBodies2D(simulation, scene)
  else for (const map of scene.tilemaps ?? []) if (ids.includes(map)) addTilemapColliders2D(simulation, map)
}
