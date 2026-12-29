import type { PresentationFlag } from '../view/presentation.ts'
import type { FilterAccess } from '../view/filters.ts'
import type { Renderer, Simulation, SimulationView } from '../engine/types.ts'
import { planOf } from '../engine/plan.ts'
import { rendererHost } from '../simulation/renderer.ts'
import { runOf } from '../simulation/run.ts'
import { motionLevel } from './motion.ts'

/**
 * Validates a named presentation preference.
 * @param definition - Preference metadata and default value.
 */
export function presentationFlag(definition: PresentationFlag): PresentationFlag {
  const { id, label, help, default: value } = definition
  if (
    !/^(?:[a-z][a-z0-9-]*:)?[a-zA-Z][\w-]*$/.test(id) ||
    id.startsWith('entity:') ||
    !label ||
    typeof label !== 'string' ||
    typeof value !== 'boolean' ||
    (help !== undefined && (!help || typeof help !== 'string'))
  )
    throw Error('Invalid presentation flag "' + id + '". Give a name or <id>:<name>, a label and a boolean default.')
  return definition
}

/**
 * Reads the active value of a presentation flag.
 * @param from - View or renderer supplying preferences.
 * @param id - Flag identifier.
 */
export function presentationFlagOn(from: SimulationView | Renderer, id: string): boolean {
  if (planOf(from.plan).ticking || 'spawn' in from)
    throw Error('Cannot read presentation flag "' + id + '" during a tick.')
  const flag = from.plan.presentationFlags.find((item) => item.id === id)
  if (!flag) throw Error('Unknown presentation flag "' + id + '".')
  const renderer = 'state' in from ? runOf(from as unknown as Simulation).preparing : from
  const flags = renderer ? rendererHost(renderer).flags : undefined
  return flags?.[id] ?? flag.default
}

/**
 * Derives filter accessibility settings from motion preferences.
 * @param player - Renderer supplying the preference.
 */
export function filterAccess(player?: Renderer): FilterAccess {
  const level = player ? motionLevel(player) : 0
  const access = { lessMotion: level > 0, lessFlashing: level === 2 }
  if (!player?.plan.presentationFlags.length) return access
  const settings = rendererHost(player).flags
  const flags: Record<string, boolean> = {}
  for (const flag of player.plan.presentationFlags) flags[flag.id] = settings?.[flag.id] ?? flag.default
  return { ...access, flags }
}
