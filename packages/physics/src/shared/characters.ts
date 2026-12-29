import { Events, clamp, lerp, smoothStep, ticksPerSecond, type Simulation, type Impact } from '@automataframework/core'
import { z } from 'zod'

export const distance = z.number().nonnegative()
export const count = z.int().nonnegative()
const planar = z.object({ x: z.number(), y: z.number() })
export const savedSteering = z.object({ acceleration2D: planar, previousTarget2D: planar }).exactOptional()
export const supportFields = Object.freeze({
  supported: z.boolean().exactOptional(),
  lastSupportTick: z.int().exactOptional(),
  ignoreSupportUntil: count.exactOptional(),
})
export const movementFiles = z.record(z.string(), z.string().min(1)).optional()

export function roster<Character>() {
  return {
    characters: new Map<string, Character>(),
    movementFiles: new Map<string, string>(),
    walks: new Map<string, () => void>(),
  }
}
export type Roster<Character> = ReturnType<typeof roster<Character>>

export function forget(live: Roster<unknown>, id: string) {
  live.characters.delete(id)
  live.movementFiles.delete(id)
  live.walks.delete(id)
}
export function saveCharacters<Character>({ characters, movementFiles: files }: Roster<Character>) {
  return {
    characters: structuredClone(Object.fromEntries(characters)),
    ...(files.size && { movementFiles: Object.fromEntries(files) }),
  }
}
export function loadCharacters<Character, Saved>(
  live: Roster<Character> & { bodies: Map<string, number> },
  data: {
    characters?: Record<string, Saved> | undefined
    movementFiles?: Record<string, string> | undefined
  },
  idOf: (value: Saved) => string,
  restore: (value: Saved, file?: string) => Character,
) {
  const entries = Object.entries(data.characters ?? {})
  if (entries.some(([id, item]) => id !== idOf(item) || !live.bodies.has(id))) throw Error('Invalid character body.')
  live.characters = new Map(entries.map(([id, item]) => [id, restore(item, data.movementFiles?.[id])]))
  live.movementFiles = new Map(Object.entries(data.movementFiles ?? {}))
  for (const id of live.movementFiles.keys()) if (!live.characters.has(id)) throw Error('Invalid character movement.')
}

export function finishWalks({ walks }: Roster<unknown>) {
  for (const walk of walks.values()) walk()
  walks.clear()
}

/** Use the unrounded travel only when the solver reached it within four float32 increments. */
export function travel(before: number, after: number, velocity: number) {
  const moved = after - before
  const expected = velocity / ticksPerSecond
  const resolution = Math.max(Math.abs(before), Math.abs(after)) * (1 / 2097152)
  return moved && Math.abs(moved - expected) <= resolution ? expected : moved
}

/** Convert the distance left over in an older character save to a fraction of a step. */
export function savedPhase(phase: number | undefined, previous: number | undefined, length: () => number) {
  return phase ?? distance.parse(distance.parse(previous) / length())
}

type Gait = { speed: number; walkShare?: number; walkStepDistance?: number; stepDistance?: number | undefined }

/**
 * Advances a grounded capsule by the distance travelled this tick and returns the number of step events fired.
 * @param simulation - Simulation receiving the events.
 * @param capsule - Capsule counting fractional steps.
 * @param walked - Ground distance travelled relative to the supporting surface.
 * @param movement - Full speed and walking and running step lengths in the same units as the distance.
 * @param impact - Position and subject of each step.
 * @param stride - Fixed step length that overrides speed scaling.
 */
export function footsteps(
  simulation: Simulation,
  capsule: { stepPhase: number },
  walked: number,
  { speed, walkShare = 0.4, walkStepDistance = 0.7, stepDistance = 1.4 }: Gait,
  impact: Impact,
  stride?: number,
): number {
  const share =
    walkShare === 1 ? 0 : speed > 0 ? clamp(((walked * ticksPerSecond) / speed - walkShare) / (1 - walkShare)) : 1
  const length = stride ?? lerp(walkStepDistance, stepDistance, smoothStep(share))
  const before = capsule.stepPhase ?? 0
  const next = before + walked / length
  // Snap round-off at step boundaries and bound the event count even for extreme saved phases.
  const whole = Math.floor(next + Number.EPSILON * 16 * Math.max(1, next))
  const steps = whole - Math.floor(before)
  if (!(length > 0) || !Number.isFinite(length) || !Number.isFinite(steps) || steps < 0 || steps > 65536)
    throw new RangeError('Choose a positive stepDistance that gives at most 65536 steps per tick.')
  capsule.stepPhase = Math.max(next, whole)
  for (let index = 0; index < steps; index++) simulation.trigger(Events.step, impact)
  return steps
}
