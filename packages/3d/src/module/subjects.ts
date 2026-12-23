import {
  type FoundSubject,
  type Json,
  type Simulation,
  type SimulationView,
  type SubjectFinder,
  type Vector3D,
  sharedCache,
  sharedObject,
} from '@automataframework/core'
import { invert3D, transform3D } from '../geometry/matrix.ts'
import { type ResolvedScene3D, type SceneState3D, changeObject3D as change, resolveScene3D } from '../scene/resolve.ts'
import type { Scene3D, SceneChange3D } from '../scene/schema.ts'
import { findObject3D, objectOf3D, scene3D, worldPlace3D } from './scene.ts'

type Running = Simulation | SimulationView
type Resolved = { file: Scene3D; scene: ResolvedScene3D; moves: number }
type SceneFinder3D = SubjectFinder & {
  change3D(simulation: Simulation, path: string, fields: SceneChange3D): void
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
    if (cache.resolved?.file !== file || cache.resolved.moves !== moves)
      cache.resolved = {
        file,
        moves,
        scene: resolveScene3D(file, { scene: file.id, changes: structuredClone(changes) as SceneState3D['changes'] }),
      }
    return cache.resolved.scene
  }

  const finder: SceneFinder3D = {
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
  return { finder, movedScene, keys: [moved, last] }
}

/** Changes a thing of the running scene. The change is saved with the game and never written to the file. */
export function changeObject3D(simulation: Simulation, path: string, fields: SceneChange3D): void {
  const finder = simulation.plan.subjects.find((one): one is SceneFinder3D => 'change3D' in one)
  if (!finder) throw Error("Name the scene to change in the game's modules, such as `module3D({ scene: 'yard' })`.")
  finder.change3D(simulation, path, fields)
}
