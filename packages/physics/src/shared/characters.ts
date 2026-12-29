import { Events, ticksPerSecond, type Simulation, type Impact } from '@automataframework/core'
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
export function loadCharacters<Character>(
  live: Roster<Character> & { bodies: Map<string, number> },
  data: {
    characters?: Record<string, Character> | undefined
    movementFiles?: Record<string, string> | undefined
  },
  idOf: (value: Character) => string,
) {
  const entries = Object.entries(data.characters ?? {})
  if (entries.some(([id, item]) => id !== idOf(item) || !live.bodies.has(id))) throw Error('Invalid character body.')
  live.characters = new Map(entries)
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
  const resolution = Math.max(Math.abs(before), Math.abs(after)) * 2 ** -21
  return moved && Math.abs(moved - expected) <= resolution ? expected : moved
}

export function footsteps(
  simulation: Simulation,
  counter: { distanceSinceStep: number },
  walked: number,
  stepDistance: number,
  impact: Impact,
) {
  const total = counter.distanceSinceStep + walked
  const steps = total / stepDistance
  // A subnormal step can round subtraction back to the original distance or flood a tick with events.
  if (!(stepDistance > 0) || !Number.isFinite(stepDistance) || !Number.isFinite(steps) || steps > 65536)
    throw new RangeError('Choose a positive stepDistance that gives at most 65536 steps per tick.')
  const whole = Math.floor(steps + Number.EPSILON * 16)
  counter.distanceSinceStep = Math.max(0, total - whole * stepDistance)
  for (let index = 0; index < whole; index++) simulation.trigger(Events.step, impact)
}
