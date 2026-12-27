import type { Entity } from 'koota'
import type { Simulation, Json } from '../engine/types.ts'
import { scene } from '../subjects/scene.ts'
import { tween } from '../numbers/eases.ts'
import { slotOf } from '../tweens/targets.ts'
import type { Clip2D } from './clip.ts'

/** Animates a property along a timeline. */
export type PropertyTrack = NonNullable<Clip2D['propertyTracks']>[number]

function sample(keys: PropertyTrack['keys'], at: number) {
  const next = keys.findIndex((key) => key.at > at)
  if (next < 0) return keys.at(-1)!.value
  if (!next) return keys[0]!.value
  const from = keys[next - 1]!,
    to = keys[next]!
  return from.ease === 'step' ? from.value : tween(from.value, to.value, (at - from.at) / (to.at - from.at), from.ease)
}

/**
 * Samples property tracks and applies them to an entity.
 * @param simulation - Simulation that owns the state.
 * @param entity - Entity receiving changes.
 * @param tracks - Property curves to evaluate.
 * @param at - Playback position.
 * @param length - Clip duration.
 * @param loop - Whether the timeline wraps.
 * @param unitsPerTick - Timeline units per simulation tick.
 */
export function applyPropertyTracks(
  simulation: Simulation,
  entity: Entity,
  tracks: readonly PropertyTrack[] | undefined,
  at: number,
  length: number,
  loop: boolean,
  unitsPerTick = 1,
) {
  if (!tracks?.length) return
  const time = (loop && length > 0 ? at % length : Math.min(at, length)) * unitsPerTick
  for (const { target, keys } of tracks) {
    const value = sample(keys, time)
    if ('trait' in target) {
      const slot = slotOf(simulation, { entity, ...target })
      if (!slot) throw Error('No numeric field ' + target.trait + '.' + target.field + ' on the playing entity.')
      slot.written(value)
    } else {
      const patch = target.field
        .split('.')
        .reduceRight<Record<string, Json>>(
          (child, key, index, list) => ({ [key]: index === list.length - 1 ? value : child }),
          {},
        )
      scene(simulation, target.object).change(simulation, target.object, patch)
    }
  }
}
