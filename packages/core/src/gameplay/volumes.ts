import { sharedObject } from '../engine/keys.ts'
import type { Simulation, SimulationView, Json } from '../engine/types.ts'
import { findSubject } from '../subjects/find.ts'
import type { Place } from '../view/stage.ts'
import type { RuleMemory } from '../world/types.ts'
import { distance2D } from '../numbers/vector-2d.ts'
import { distance3D } from '../numbers/vector-3d.ts'
import { effector2D, effector3D, type Effector2D, type Effector3D, type Interact } from './schema.ts'

export type Dimension = '2D' | '3D'
export type Volume = Effector2D | Effector3D
type Reading = Simulation | SimulationView
type State = {
  changes: Record<string, Volume>
  occupants: Record<string, string[]>
  choices: Record<number, { lit: number; held: number; option: string }>
  memory?: RuleMemory
}
export type Objects = (
  simulation: Reading,
) => readonly { id: string; components?: Record<string, unknown> | undefined }[]
export function sceneTags(dimension: Dimension, objects: Objects) {
  const key = sharedObject('gameplay' + dimension, {
    create: (): State => ({ changes: {}, occupants: {}, choices: {} }),
    save: (state) =>
      state.memory || Object.values(state).some((value) => Object.keys(value).length) ? (state as Json) : undefined,
    load: (data) => data as State,
  })
  function read(simulation: Reading) {
    const state = simulation.shared(key) as State
    const zones: { volume: Volume; center: Place }[] = []
    const options: { target: string; interact: Interact }[] = []
    for (const { id, components } of objects(simulation)) {
      const source = components?.['effector' + dimension] as Volume | undefined
      if (source) {
        const center = findSubject(simulation, id)?.place
        const volume = Object.hasOwn(state.changes, source.id) ? state.changes[source.id]! : source
        if (center) zones.push({ volume, center })
      }
      const interact = components?.['interact' + dimension] as Interact | undefined
      if (interact) options.push({ target: id, interact })
    }
    zones.sort((a, b) => (a.volume.id < b.volume.id ? -1 : a.volume.id === b.volume.id ? 0 : 1))
    for (const [index, zone] of zones.entries())
      if (zone.volume.id === zones[index - 1]?.volume.id) throw Error('Duplicate effector ' + zone.volume.id)
    return { state, zones, options }
  }
  return { key, dimension, read }
}
export type Tags = ReturnType<typeof sceneTags>
export function tags(simulation: Reading, dimension: Dimension) {
  const scene = simulation.plan.subjects.find(
    (item): item is typeof item & { gameplay: Tags } =>
      'gameplay' in item && (item.gameplay as Tags).dimension === dimension,
  )
  return scene?.gameplay?.read(simulation)
}
export function contains({ volume, center }: { volume: Volume; center: Place }, point: Place) {
  if (!volume.enabled || 'z' in center !== 'z' in point) return false
  const { shape } = volume
  if ('circle' in shape) return distance2D(point, center) <= shape.circle
  if ('sphere' in shape) return 'z' in center && 'z' in point && distance3D(point, center) <= shape.sphere
  const { box } = shape
  return (
    Math.abs(point.x - center.x) * 2 <= box.x &&
    Math.abs(point.y - center.y) * 2 <= box.y &&
    (!('z' in box) || ('z' in point && 'z' in center && Math.abs(point.z - center.z) * 2 <= box.z))
  )
}
export function inside(simulation: Reading, who: string, id: string, player?: number) {
  const point = findSubject(simulation, who, player)?.place
  return (
    !!point &&
    !!tags(simulation, 'z' in point ? '3D' : '2D')?.zones.some((zone) => zone.volume.id === id && contains(zone, point))
  )
}
function changeVolume(simulation: Simulation, dimension: Dimension, id: string, change: Partial<Volume>) {
  const scene = tags(simulation, dimension)
  const volume = scene?.zones.find((zone) => zone.volume.id === id)?.volume
  if (!scene || !volume) throw Error('Unknown effector "' + id + '".')
  const schema = dimension === '2D' ? effector2D : effector3D
  scene.state.changes[id] = schema.parse({ ...volume, ...change, id })
}
/**
 * Changes selected fields of a 2D effector.
 * @param simulation - Simulation that owns the state.
 * @param id - Effector ID.
 * @param change - New field values.
 */
export function setEffector2D(simulation: Simulation, id: string, change: Partial<Effector2D>) {
  changeVolume(simulation, '2D', id, change)
}
/**
 * Changes selected fields of a 3D effector.
 * @param simulation - Simulation that owns the state.
 * @param id - Effector ID.
 * @param change - New field values.
 */
export function setEffector3D(simulation: Simulation, id: string, change: Partial<Effector3D>) {
  changeVolume(simulation, '3D', id, change)
}
