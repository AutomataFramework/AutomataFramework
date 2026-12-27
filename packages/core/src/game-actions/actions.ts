import { z } from 'zod'
import type { GameAction } from '../engine/types.ts'
import { field } from '../fields/field.ts'
import { findSubject } from '../subjects/find.ts'
import { playSound } from '../requests/position.ts'

/**
 * Validates and returns a named game action.
 * @param definition - Action metadata and implementation.
 */
export function action<Params>(definition: GameAction<Params>): GameAction<Params> {
  if (!definition.name.trim() || !definition.label.trim()) throw Error('Give each game action a name and label.')
  return Object.freeze(definition)
}
/** Defines the action for playing a sound. */
export const soundAction = action({
  name: 'sound',
  label: 'Play sound',
  params: z.strictObject({
    sound: field(z.string().min(1), { label: 'Sound' }),
    at: field(z.string().min(1).optional(), { label: 'At' }),
    volume: field(z.number().min(0).max(1).optional(), { label: 'Volume', unitless: 'Full volume is one' }),
  }),
  run(simulation, { sound, at, volume }, { player }) {
    const place = at ? findSubject(simulation, at, player)?.place : undefined
    if (at && !place) throw Error('No sound source named "' + at + '".')
    playSound(simulation, sound, {
      ...(volume !== undefined && { volume }),
      ...(place && ('z' in place ? { position3D: { ...place, z: Number(place.z) } } : { position2D: place })),
    })
    return 'done'
  },
})
