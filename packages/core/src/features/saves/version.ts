import { type Problem, type Result, ok } from '../../lib/result.ts'
import { problem } from '../content/problems.ts'
import type { Entities } from '../world/snapshot.ts'

/**
 * What a step moves forward: the game's own part of a save (`state.game`), episode carry, New Game+ items, or the
 * save's `world`: its game part and its entities together, so a step can move a list out of the store into the world.
 */
export type Part = 'game' | 'carry' | 'plus' | 'world'
/** A saved world as a `world` step reads and returns it: the game part, and one plain record per entity. */
export type SavedWorld = { game: unknown; entities: Entities }
type Step = (old: unknown) => unknown
type WorldStep = (old: SavedWorld) => SavedWorld

const steps = new Map<string, Step>()
const keyOf = (gameId: string, part: Part, from: number): string => `${gameId}\u0000${part}\u0000${from}`

/**
 * Teaches the game how its `part` changed from version `from` to `from + 1`. This is the game's own version, one number
 * for the whole game, where `addUpgrade` is a file format's: a game raises its version when anything changes, often
 * nothing a save holds, so a version with no step means "no change" here, where `upgrade` refuses a missing step.
 */
export function addVersionStep(gameId: string, part: 'world', from: number, step: WorldStep): void
export function addVersionStep(gameId: string, part: 'game' | 'carry' | 'plus', from: number, step: Step): void
export function addVersionStep(gameId: string, part: Part, from: number, step: Step | WorldStep): void {
  steps.set(keyOf(gameId, part, from), step as Step)
}

export const newerVersion = (where: string): { ok: false; problems: Problem[] } => ({
  ok: false,
  problems: [problem(where, 1, 'This save is from a newer version of the game.', 'Update the game, then try again.')],
})

/**
 * Moves a saved `value` from the version it was saved at up to the running one, one step after another (a Chain of
 * Responsibility). A value from a newer version is refused: an older game cannot know what it means.
 */
export function moveForward(
  gameId: string,
  part: 'carry' | 'plus',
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

/**
 * Moves a saved state's game part and entities up to the running version, one version at a time: at each, the `game`
 * step first, then the `world` step on what it gave, so a later version's step never runs before an earlier one's.
 */
export function moveSaveForward(
  gameId: string,
  saved: SavedWorld,
  from: number,
  to: number,
  where: string,
): Result<SavedWorld> {
  if (from > to) return newerVersion(where)
  let { game, entities } = saved
  for (let version = from; version < to; version += 1) {
    const gameStep = steps.get(keyOf(gameId, 'game', version))
    if (gameStep) game = gameStep(game)
    const worldStep = steps.get(keyOf(gameId, 'world', version)) as WorldStep | undefined
    if (worldStep) ({ game, entities } = worldStep({ game, entities }))
  }
  return ok({ game, entities })
}
