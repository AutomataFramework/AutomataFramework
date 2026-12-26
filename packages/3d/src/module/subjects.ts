import {
  type FoundSubject,
  type Json,
  type Simulation,
  type SimulationView,
  type SceneObjects,
  type Vector3D,
  sharedCache,
  sharedObject,
  sceneGameplay,
} from '@automataframework/core'
import { invert3D, transform3D } from '../geometry/matrix.ts'
import { type ResolvedScene3D, type SceneState3D, changeObject3D as change, resolveScene3D } from '../scene/resolve.ts'
import { prefabReferences } from '../prefabs/links.ts'
import type { Prefab3D, Scene3D, SceneChange3D } from '../scene/schema.ts'
import { findObject3D, objectOf3D, scene3D, worldPlace3D } from './scene.ts'

type Running = Simulation | SimulationView
type Resolved = { prefabs: Record<string, Prefab3D>; file: Scene3D; scene: ResolvedScene3D; moves: number }
type SceneFinder3D = SceneObjects & {
  sceneOf(simulation: Simulation): ResolvedScene3D | undefined
  change3D(simulation: Simulation, path: string, fields: SceneChange3D): void
}

function prefabsOf(file: Scene3D, simulation: SimulationView) {
  const prefabs = new Map<string, Prefab3D>()
  const pending = prefabReferences(file)
  for (const { id } of pending) {
    if (prefabs.has(id)) continue
    const prefab = simulation.content<Prefab3D>('prefab3D', id)
    prefabs.set(id, prefab)
    pending.push(...prefabReferences(prefab))
  }
  return Object.fromEntries(prefabs)
}

/** Finds and moves the things of a scene file. A run saves only what it moved. */
export function sceneSubjects3D(id: string) {
  const moved = sharedObject('sceneChanges3D', {
    create: () => ({ changes: {} as SceneState3D['changes'], moves: 0 }),
    save: ({ changes }) => (Object.keys(changes).length ? (changes as Json) : undefined),
    load: (saved) => ({ changes: saved as SceneState3D['changes'], moves: 1 }),
  })
  const last = sharedCache('scene3D', { create: () => ({}) as { resolved?: Resolved } })

  function fileOf(simulation: SimulationView): Scene3D | undefined {
    try {
      return simulation.content(scene3D, id) as Scene3D
    } catch {
      return undefined // The id names a built room, which has no things to find.
    }
  }
  function sceneOf(running: Running): ResolvedScene3D | undefined {
    const simulation = running as SimulationView
    const file = fileOf(simulation)
    if (!file) return undefined
    const { changes, moves } = simulation.shared(moved)
    const cache = simulation.shared(last) as { resolved?: Resolved }
    const previous = cache.resolved
    if (
      previous?.file === file &&
      previous.moves === moves &&
      Object.values(previous.prefabs).every((prefab) => simulation.content('prefab3D', prefab.id) === prefab)
    )
      return previous.scene
    const prefabs = prefabsOf(file, simulation)
    cache.resolved = {
      prefabs,
      file,
      moves,
      scene: resolveScene3D(
        file,
        { scene: file.id, changes: structuredClone(changes) as SceneState3D['changes'] },
        prefabs,
      ),
    }
    Object.defineProperty(cache.resolved.scene, 'currentWorld', {
      value: (path: string) => sceneOf(simulation)?.objects.find((object) => object.id === path)?.world,
    })
    return cache.resolved.scene
  }

  const { gameplay, tick, key } = sceneGameplay('3D', (simulation) => sceneOf(simulation)?.objects ?? [])
  const finder: SceneFinder3D = {
    sceneOf,
    lamp(simulation, name) {
      const scene = sceneOf(simulation)
      return scene && findObject3D(scene, name)?.components?.light3D
    },
    change(simulation, name, fields) {
      finder.change3D(simulation, name, fields)
    },
    find(simulation, name): FoundSubject | undefined {
      const scene = sceneOf(simulation)
      const thing = scene && findObject3D(scene, name)
      return thing && { key: `scene3D:${id}/${thing.id}`, place: worldPlace3D(thing) }
    },
    place(simulation, name, place) {
      if (!('z' in place)) throw Error(`"${name}" stands in 3D. Give its new place an x, y and z.`)
      const scene = sceneOf(simulation)!
      const thing = objectOf3D(id, scene, name)
      const parent = thing.parent && scene.objects.find((object) => object.id === thing.parent)
      const inverse = parent && invert3D(parent.world)
      if (parent && !inverse)
        throw Error(
          `"${thing.id}" cannot be placed, because its parent "${parent.id}" is flat. Give the parent a scale above 0.`,
        )
      const { x, y, z }: Vector3D = inverse ? transform3D(inverse, place) : place
      finder.change3D(simulation, thing.id, { position3D: { x, y, z } })
    },
    change3D(simulation, path, fields) {
      const thing = objectOf3D(id, sceneOf(simulation) ?? { objects: [] }, path)
      const state = simulation.shared(moved)
      change({ scene: id, changes: state.changes }, thing.id, fields)
      state.moves++
    },
  }
  /** The scene in the file as it is now, with what this run moved, or nothing for a built room. */
  const movedScene = (simulation: SimulationView) => sceneOf(simulation)
  Object.assign(finder, { gameplay })
  return { finder, movedScene, tick, keys: [moved, last, key] }
}

/** Changes a thing of the running scene. The change is saved with the game and never written to the file. */
export function changeObject3D(simulation: Simulation, path: string, fields: SceneChange3D): void {
  const finder = simulation.plan.subjects.find((one): one is SceneFinder3D => 'change3D' in one)
  if (!finder) throw Error("Name the scene to change in the game's modules, such as `module3D({ scene: 'yard' })`.")
  finder.change3D(simulation, path, fields)
}
