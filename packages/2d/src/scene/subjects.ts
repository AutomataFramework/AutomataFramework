import {
  type Json,
  type DeepReadonly,
  type Simulation,
  type SimulationView,
  type SceneObjects,
  sharedObject,
  sceneGameplay,
  sharedCache,
  sceneFields,
} from '@automataframework/core'
import { type Scene2D, type SceneChange2D, scene2D } from './scene.ts'
import { named, relativeTo, resolve, sourceOf } from '../objects/resolve.ts'

type Changes = Record<string, SceneChange2D>
/** What this run changed. The file itself never changes, and a run that changed nothing saves nothing. */
const sceneChanges2D = sharedObject('sceneChanges2D', {
  create: (): Changes => ({}),
  save: (changes) => (Object.keys(changes).length ? (changes as Json) : undefined),
  load: (saved) => saved as Changes,
})

// A content swap or rollback drops shared caches. A local edit replaces only this run's resolution.
type Resolution = { current?: { file: DeepReadonly<Scene2D>; objects: ReturnType<typeof resolve> } }
const resolvedScene = sharedCache('resolvedScene2D', {
  create: (): Resolution => ({}),
})

/** Finds and changes objects in a named 2D scene. */
export type SceneFinder2D = SceneObjects & {
  sceneObjects: typeof sceneObjects
  scene2D: string
  change2D(simulation: Simulation, name: string, change: SceneChange2D): void
}

export function sceneObjects(simulation: SimulationView | Simulation, scene: DeepReadonly<Scene2D>) {
  const cache = simulation.shared(resolvedScene) as Resolution
  if (cache.current?.file !== scene) {
    cache.current = { file: scene, objects: resolve(sourceOf(scene), simulation.shared(sceneChanges2D)) }
  }
  return cache.current.objects
}

/** Finds and moves the things of one scene file by their names. */
export function sceneSubjects2D(id: string) {
  const fileOf = (simulation: Simulation | SimulationView) => simulation.content(scene2D, id)
  const object = (simulation: Simulation | SimulationView, name: string) =>
    sceneObjects(simulation, fileOf(simulation)).find((item) => item.id === name)
  const { gameplay, tick, key } = sceneGameplay('2D', (simulation) => sceneObjects(simulation, fileOf(simulation)))
  const finder: SceneFinder2D = {
    scene2D: id,
    lamp: (simulation, name) => object(simulation, name)?.components?.light3D,
    change: (simulation, name, fields) => finder.change2D(simulation, name, fields),
    sceneObjects,
    find(simulation, name) {
      const place = object(simulation, name)?.position2D
      if (!place) return undefined
      return { key: `scene2D:${id}/${name}`, place: { ...place } }
    },
    place(simulation, name, place) {
      if ('z' in place) throw Error(`"${name}" stands in 2D. Give its new place an x and a y.`)
      const file = fileOf(simulation)
      const objects = sceneObjects(simulation, file)
      const { parent } = named(sourceOf(file), name, objects)
      const origin = objects.find((item) => item.id === parent)
      finder.change2D(simulation, name, { position2D: relativeTo(place, origin) })
    },
    change2D(simulation, name, change) {
      const file = fileOf(simulation)
      named(sourceOf(file), name, sceneObjects(simulation, file))
      const changes = simulation.shared(sceneChanges2D)
      const previous = Object.hasOwn(changes, name) ? changes[name] : undefined
      const next = sceneFields.patch(previous, structuredClone(change)) as SceneChange2D
      const objects = resolve(sourceOf(file), { ...changes, [name]: next })
      simulation.shared(resolvedScene).current = { file, objects }
      changes[name] = next
    },
  }
  Object.assign(finder, { gameplay })
  return { finder, tick, keys: [sceneChanges2D, resolvedScene, key] }
}

/**
 * Changes a thing of the scene in this run only. It is saved state.
 * @param simulation - Simulation that owns the state.
 * @param name - Object name within the scene.
 * @param change - Edits to apply for this run.
 */
export function changeObject2D(simulation: Simulation, name: string, change: SceneChange2D): void {
  const finder = simulation.plan.subjects.find((one): one is SceneFinder2D => 'change2D' in one)
  if (!finder) throw Error("Name the scene to change in the game's modules, such as `module2D({ scene: 'yard' })`.")
  finder.change2D(simulation, name, change)
}
