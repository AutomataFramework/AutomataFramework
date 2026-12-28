import type { Entity } from 'koota'
import type { Simulation, ActionCall } from '../engine/types.ts'
import { gameTick } from '../numbers/timers.ts'
import { findSubject } from '../subjects/find.ts'
import { type AnimationPosition, animationPlayback, subjectName } from '../world/traits.ts'
import { compare } from '../numbers/compare.ts'
import type { AnimationFile3D } from './skeleton.ts'
import type { AnimationFile2D, AnimationLayer } from './animation.ts'

type File = AnimationFile2D | AnimationFile3D
type Values = Record<string, number | boolean>

export function advance(layer: AnimationLayer, values: Values, tick: number, last?: AnimationPosition) {
  const from = last?.state ?? layer.start
  const at = last ? last.at + (tick - last.tick) * last.speed : 0
  const change = layer.transitions.find(
    (item) =>
      (item.from === from || item.from === '*') &&
      (!item.afterEnd || (last && at >= last.length)) &&
      item.when.every((test) => compare(values[test.parameter]!, test)),
  )
  const state = layer.states.find((item) => item.id === (change?.to ?? from))!
  const speed = state.speedFrom ? Number(values[state.speedFrom]) : (state.speed ?? 1)
  return {
    state,
    speed,
    change,
    finished: change?.afterEnd ? last : undefined,
    at: change ? 0 : at,
    before: change || !last ? -1 : last.at,
  }
}

function start(simulation: Simulation, entity: Entity, kind: File['kind'], id: string) {
  const { parameters } = simulation.content<File>(kind, id)
  const values = Object.fromEntries(
    Object.entries(parameters).map(([key, type]) => [key, type === 'number' ? 0 : false]),
  )
  const playback = { kind, id, values, layers: [] as AnimationPosition[] }
  if (entity.has(animationPlayback)) entity.set(animationPlayback, playback)
  else entity.add(animationPlayback(playback))
}
/**
 * Starts a 2D animation on an entity.
 * @param simulation - Simulation that owns the state.
 * @param entity - Entity to animate.
 * @param id - Animation resource ID.
 */
export function playAnimation2D(simulation: Simulation, entity: Entity, id: string) {
  start(simulation, entity, 'animation2D', id)
}
/**
 * Starts a 3D animation on an entity.
 * @param simulation - Simulation that owns the state.
 * @param entity - Entity to animate.
 * @param id - Animation resource ID.
 * @example `playAnimation3D(simulation, actor, 'locomotion')`
 */
export function playAnimation3D(simulation: Simulation, entity: Entity, id: string) {
  start(simulation, entity, 'animation3D', id)
}

function set(simulation: Simulation, entity: Entity, name: string, value: number | boolean, kind?: File['kind']) {
  const current = entity.get(animationPlayback)
  if (!current || (kind && current.kind !== kind)) throw Error('Start the animation on this entity first.')
  const { parameters } = simulation.content<File>(current.kind, current.id)
  const type = parameters[name]
  if (!Object.hasOwn(parameters, name) || (type === 'number' ? !Number.isFinite(value) : typeof value !== 'boolean'))
    throw Error('Invalid animation parameter "' + name + '" for ' + current.id + '.')
  current.values[name] = value
}
/**
 * Sets a parameter in an entity's 2D animation.
 * @param simulation - Simulation that owns the state.
 * @param entity - Animated entity.
 * @param name - Parameter name.
 * @param value - New parameter value.
 */
export function setAnimation2D(simulation: Simulation, entity: Entity, name: string, value: number | boolean) {
  set(simulation, entity, name, value, 'animation2D')
}
/**
 * Sets a parameter in an entity's 3D animation.
 * @param simulation - Simulation that owns the state.
 * @param entity - Animated entity.
 * @param name - Parameter name.
 * @param value - New parameter value.
 * @example `setAnimation3D(simulation, actor, 'speed', 1.7)`
 */
export function setAnimation3D(simulation: Simulation, entity: Entity, name: string, value: number | boolean) {
  set(simulation, entity, name, value, 'animation3D')
}
export function animate(
  simulation: Simulation,
  { who, name, value }: { who: string; name: string; value: number | boolean },
  { player }: ActionCall,
) {
  const entity =
    findSubject(simulation, who, player)?.entity ??
    simulation.query(subjectName).find((item) => item.get(subjectName)!.name === who)
  if (entity === undefined) throw Error('No animated entity named "' + who + '".')
  set(simulation, entity, name, value)
}

/**
 * Advances animation playback and applies its sampled state.
 * @param simulation - Simulation that owns the state.
 * @param entity - Animated entity.
 * @param kind - Animation file kind.
 * @param apply - Receives the updated playback position.
 */
export function stepAnimation(
  simulation: Simulation,
  entity: Entity,
  kind: File['kind'],
  apply: (
    position: ReturnType<typeof advance>,
    index: number,
    joints?: readonly string[],
  ) => { length: number; loop: boolean },
) {
  const playback = entity.get(animationPlayback)
  if (playback?.kind !== kind) return false
  const file = simulation.content<File>(kind, playback.id)
  const tick = gameTick(simulation)
  const next = file.layers.map((layer, index) => advance(layer, playback.values, tick, playback.layers[index]))
  for (const [key, type] of Object.entries(file.parameters)) if (type === 'trigger') playback.values[key] = false
  playback.layers = next.map((position, index) => {
    const layer = file.layers[index]!
    const { length, loop } = apply(position, index, 'joints' in layer ? layer.joints : undefined)
    return {
      state: position.state.id,
      clip: position.state.clip,
      at: position.at,
      tick,
      speed: Math.max(0, position.speed),
      length,
      loop,
    }
  })
  return true
}
