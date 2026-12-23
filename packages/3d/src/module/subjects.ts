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
import { type ResolvedScene3D, type SceneState3D, changeObject3D, resolveScene3D } from '../scene/resolve.ts'
import type { Scene3D } from '../scene/schema.ts'

type Running = Simulation | SimulationView
type Resolved = { file: Scene3D; scene: ResolvedScene3D; moves: number }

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
      return simulation.content<Scene3D>('scene3D', id)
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
  function thingOf(simulation: Running, name: string) {
    const objects = sceneOf(simulation)?.objects ?? []
    const exact = objects.find((object) => object.id === name)
    if (exact) return exact
    const inside = objects.filter((object) => object.id.endsWith('/' + name))
    if (inside.length > 1)
      throw Error(`The scene has ${inside.length} things called "${name}". Use a path such as "${inside[0]!.id}".`)
    return inside[0]
  }

  const finder: SubjectFinder = {
    find(simulation, name): FoundSubject | undefined {
      const thing = thingOf(simulation, name)
      if (!thing) return undefined
      const place = thing.parent ? { x: thing.world[12]!, y: thing.world[13]!, z: thing.world[14]! } : thing.position3D
      return { key: `scene3D:${id}/${thing.id}`, place: { ...place } }
    },
    place(simulation, name, place) {
      if (!('z' in place)) throw Error(`"${name}" stands in 3D. Give its new place an x, y and z.`)
      const thing = thingOf(simulation, name)!
      const parent = thing.parent && sceneOf(simulation)!.objects.find((object) => object.id === thing.parent)
      const inverse = parent && invert3D(parent.world)
      if (parent && !inverse)
        throw Error(
          `"${thing.id}" cannot be placed, because its parent "${parent.id}" is flat. Give the parent a scale above 0.`,
        )
      const { x, y, z }: Vector3D = inverse ? transform3D(inverse, place) : place
      const state = simulation.shared(moved)
      changeObject3D({ scene: id, changes: state.changes }, thing.id, { position3D: { x, y, z } })
      state.moves++
    },
  }
  /** The scene as this run left it, or nothing while it stands as the file says. */
  const movedScene = (simulation: SimulationView) => (simulation.shared(moved).moves ? sceneOf(simulation) : undefined)
  return { finder, movedScene, keys: [moved, last] }
}
