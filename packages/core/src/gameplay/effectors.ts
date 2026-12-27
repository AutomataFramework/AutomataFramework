import { compareNames } from '../numbers/compare.ts'
import type { z } from 'zod'
import { Events, sharedCache } from '../engine/keys.ts'
import { planOf } from '../engine/plan.ts'
import type { Engine, FoundSubject, SharedKey, Simulation } from '../engine/types.ts'
import { gameTick } from '../numbers/timers.ts'
import type { Vector2D } from '../numbers/vector-2d.ts'
import { add3D, normalize3D, scale3D, subtract3D, type Vector3D } from '../numbers/vector-3d.ts'
import { entitiesOf } from '../snapshot/snapshot.ts'
import { findSubject } from '../subjects/find.ts'
import type { Place } from '../view/stage.ts'
import type { Effector2D, Effector3D } from './schema.ts'
import { contains, tags, type Dimension, type Tags, type Volume } from './volumes.ts'

export type { EffectorVisit } from '../engine/keys.ts'
/** Entry and exit events identify the effector and the subject crossing its boundary. */
export const { effectorEntered, effectorLeft } = Events
/** Describes the response to an effector visit. */
export type EffectorEffect<VolumeType, Vector> = {
  readonly name: string
  readonly params?: z.ZodType
  force?(point: Vector, effector: VolumeType, tick: number): Vector
  act?(simulation: Simulation, subject: FoundSubject, effector: VolumeType): void
}

type Effect = EffectorEffect<Volume, Place>
const builtins = ['wind', 'attract', 'repel', 'drag', 'trigger'] as const
const effectName = (dimension: Dimension, name: string) => 'effector' + dimension + ':' + name
function register(engine: Engine, dimension: Dimension, effect: Effect) {
  if (!effect.name.trim() || builtins.some((name) => effect.name === name)) throw Error('Choose a new effector name.')
  return engine.shared(sharedCache(effectName(dimension, effect.name), { create: () => effect }))
}
/**
 * Registers a response to 2D effector visits.
 * @param engine - Engine receiving the response.
 * @param effect - Effect to apply.
 */
export function addEffectorEffect2D(engine: Engine, effect: EffectorEffect<Effector2D, Vector2D>) {
  return register(engine, '2D', effect)
}
/**
 * Registers a response to 3D effector visits.
 * @param engine - Engine receiving the response.
 * @param effect - Effect to apply.
 */
export function addEffectorEffect3D(engine: Engine, effect: EffectorEffect<Effector3D, Vector3D>) {
  return register(engine, '3D', effect)
}
function extension(simulation: Simulation, dimension: Dimension, volume: Volume) {
  if (builtins.some((name) => volume.effect === name)) return
  const key = planOf(simulation.plan).keys.get(effectName(dimension, volume.effect)) as SharedKey<Effect> | undefined
  if (!key) throw Error('Unknown effector effect "' + volume.effect + '".')
  const effect = simulation.shared(key)
  effect.params?.parse(volume.params)
  return effect
}
function subjects(simulation: Simulation) {
  const found = new Map<string, FoundSubject>()
  for (const { id } of simulation.state.players) {
    const player = findSubject(simulation, 'player', id)
    if (player) found.set(player.key, player)
  }
  for (const entity of entitiesOf(simulation.entities)) {
    const thing = findSubject(simulation, entity)
    if (thing && !found.has(thing.key)) found.set(thing.key, thing)
  }
  return [...found.values()].toSorted((a, b) => compareNames(a.key, b.key))
}
export function visit(simulation: Simulation, dimension: Dimension, { zones, state }: ReturnType<Tags['read']>) {
  if (!zones.length) return
  const things = subjects(simulation)
  for (const zone of zones) {
    const { volume } = zone
    const effect = extension(simulation, dimension, volume)
    const before = new Set(Object.hasOwn(state.occupants, volume.id) ? state.occupants[volume.id] : [])
    const keys: string[] = []
    for (const thing of things) {
      const now = contains(zone, thing.place)
      if (now !== before.has(thing.key)) {
        const { player } = thing
        simulation.trigger(now ? effectorEntered : effectorLeft, {
          effector: volume.id,
          subject: thing.entity ?? thing.key,
          ...(player !== undefined && { player }),
        })
      }
      if (!now) continue
      keys.push(thing.key)
      effect?.act?.(simulation, thing, volume)
    }
    if (keys.length) state.occupants[volume.id] = keys
    else delete state.occupants[volume.id]
  }
}

function vector(point: Place): Vector3D {
  return 'z' in point ? point : { ...point, z: 0 }
}
function force(volume: Volume, center: Place, point: Place, velocity: Place) {
  const { effect, strength } = volume
  if (effect === 'drag') return scale3D(vector(velocity), -strength)
  const direction =
    effect === 'wind'
      ? (('direction3D' in volume ? volume.direction3D : 'direction2D' in volume ? volume.direction2D : undefined) ?? {
          x: 0,
          y: 0,
        })
      : subtract3D(vector(center), vector(point))
  return scale3D(normalize3D(vector(direction)), effect === 'repel' ? -strength : strength)
}

/**
 * Resolve volumes once, then sample the same field for each body or spring.
 * @param simulation - Simulation that owns the state.
 * @param dimension - Coordinate system to query.
 * @param affects - Category affected by the forces.
 */
export function effectorForces(simulation: Simulation, dimension: Dimension, affects: Volume['affects'][number]) {
  const zones = tags(simulation, dimension)?.zones.filter(
    ({ volume }) => volume.enabled && volume.effect !== 'trigger' && volume.affects.includes(affects),
  )
  if (!zones?.length) return
  const tick = gameTick(simulation)
  const active = zones.map((zone) => ({
    volume: zone.volume,
    center: zone.center,
    custom: extension(simulation, dimension, zone.volume),
  }))
  return (point: Place, velocity: Place) => {
    const total = { x: 0, y: 0, z: 0 }
    for (const zone of active) {
      if (!contains(zone, point)) continue
      const { volume, center, custom } = zone
      const value = custom ? custom.force?.(point, volume, tick) : force(volume, center, point, velocity)
      if (value) add3D(total, vector(value), total)
    }
    return total
  }
}
