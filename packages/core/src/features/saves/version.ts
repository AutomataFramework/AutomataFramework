import { type Result, fail, ok } from '../../lib/result.ts'
import { problem } from '../content/problems.ts'

/** What a step moves forward: the game's own part of a save (`state.game`), or what an episode carries to the next. */
export type Part = 'game' | 'carry'
type Step = (old: unknown) => unknown

const steps = new Map<string, Step>()
const keyOf = (gameId: string, part: Part, from: number): string => `${gameId}\u0000${part}\u0000${from}`

/**
 * Teaches the game how its `part` changed from version `from` to `from + 1`. This is the game's own version, one number
 * for the whole game, where `addUpgrade` is a file format's: a game raises its version when anything changes, often
 * nothing a save holds, so a version with no step means "no change" here, where `upgrade` refuses a missing step.
 */
export function addVersionStep(gameId: string, part: Part, from: number, step: Step): void {
  steps.set(keyOf(gameId, part, from), step)
}

const newerVersion = (where: string) =>
  fail([problem(where, 1, 'This save is from a newer version of the game.', 'Update the game, then try again.')])

/**
 * Moves a saved `value` from the version it was saved at up to the running one, one step after another (a Chain of
 * Responsibility). A value from a newer version is refused: an older game cannot know what it means.
 */
export function moveForward(
  gameId: string,
  part: Part,
  value: unknown,
  from: number,
  to: number,
  where: string,
): Result<unknown> {
  if (from > to) return newerVersion(where)
  let current = value
  for (let version = from; version < to; version += 1) {
    const step = steps.get(keyOf(gameId, part, version))
    if (step) current = step(current)
  }
  return ok(current)
}
