import {
  type Json,
  type DeepReadonly,
  type Simulation,
  type SimulationView,
  type SubjectFinder,
  sharedObject,
} from '@automataframework/core'
import { type Scene2D, type SceneChange2D, objectOf2D, placeOf2D, scene2D } from './scene.ts'

type Changes = Record<string, SceneChange2D>
/** What this run changed. The file itself never changes, and a run that changed nothing saves nothing. */
const sceneChanges2D = sharedObject('sceneChanges2D', {
  create: (): Changes => ({}),
  save: (changes) => (Object.keys(changes).length ? (changes as Json) : undefined),
  load: (saved) => saved as Changes,
})

type SceneFinder2D = SubjectFinder & {
  scene2D: string
  change2D(simulation: Simulation, name: string, change: SceneChange2D): void
}

export function sceneObjects(simulation: SimulationView, scene: DeepReadonly<Scene2D>) {
  const changes = simulation.shared(sceneChanges2D)
  return scene.objects.map((item) => ({ ...item, ...changes[item.id] }))
}

/** Finds and moves the things of one scene file by their names. */
export function sceneSubjects2D(id: string) {
  const fileOf = (simulation: Simulation | SimulationView) => simulation.content(scene2D, id)
  const finder: SceneFinder2D = {
    scene2D: id,
    find(simulation, name) {
      const file = fileOf(simulation)
      if (!file.objects.some((object) => object.id === name)) return undefined
      const place = simulation.shared(sceneChanges2D)[name]?.position2D ?? placeOf2D(file, name)
      return { key: `scene2D:${id}/${name}`, place: { ...place } }
    },
    place(simulation, name, place) {
      if ('z' in place) throw Error(`"${name}" stands in 2D. Give its new place an x and a y.`)
      finder.change2D(simulation, name, { position2D: { x: place.x, y: place.y } })
    },
    change2D(simulation, name, change) {
      objectOf2D(fileOf(simulation), name)
      const changes = simulation.shared(sceneChanges2D)
      changes[name] = { ...changes[name], ...structuredClone(change) }
    },
  }
  return { finder, keys: [sceneChanges2D] }
}

/** Changes a thing of the scene in this run only. It is saved state. */
export function changeObject2D(simulation: Simulation, name: string, change: SceneChange2D): void {
  const finder = simulation.plan.subjects.find((one): one is SceneFinder2D => 'change2D' in one)
  if (!finder) throw Error("Name the scene to change in the game's modules, such as `module2D({ scene: 'yard' })`.")
  finder.change2D(simulation, name, change)
}
