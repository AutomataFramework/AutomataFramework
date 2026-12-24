import { isObject } from '../lib/json.ts'

/** Moves a content file, save or play one format forward, keyed by the format each step starts from. */
export type Upgrades = Readonly<Record<number, (old: unknown) => unknown>>

/** Runs each step from format `from` up to `to`. `stuckAt` is the first format that has no step. */
export function stepForward(
  file: unknown,
  from: number,
  to: number,
  steps: Upgrades,
): { file: unknown; stuckAt?: number } {
  let current = file
  for (let format = from; format < to; format += 1) {
    const step = steps[format]
    if (!step) return { file: current, stuckAt: format }
    const next = step(current)
    current = isObject(next) ? { ...next, format: format + 1 } : next
  }
  return { file: current }
}
/** Moves one part of a game's save from version `from` to the next. */
export type VersionStep = {
  part: 'game' | 'carry' | 'plus' | 'world'
  from: number
  step(value: unknown): unknown
}
