import { type Problem, type Result, ok } from '../lib/result.ts'
import { problem } from '../kinds/problems.ts'
import type { Entities } from '../snapshot/snapshot.ts'
import type { VersionStep } from '../world/versions.ts'

/** A saved world as a `world` step reads and returns it: the game part, and one plain record per entity. */
export type SavedWorld = { game: unknown; entities: Entities }
type WorldStep = (old: SavedWorld) => SavedWorld

type Steps = readonly VersionStep[]

export const newerVersion = (where: string): { ok: false; problems: Problem[] } => ({
  ok: false,
  problems: [problem(where, 1, 'This save is from a newer version of the game.', 'Update the game, then try again.')],
})

/**
 * Moves a saved `value` from the version it was saved at up to the running one, one step after another (a Chain of
 * Responsibility). A value from a newer version is refused: an older game cannot know what it means.
 */
export function moveForward(
  steps: Steps,
  part: 'carry' | 'plus',
  value: unknown,
  from: number,
  to: number,
  where: string,
): Result<unknown> {
  if (from > to) return newerVersion(where)
  let current = value
  for (let version = from; version < to; version += 1) {
    const step = steps.find((entry) => entry.part === part && entry.from === version)?.step
    if (step) current = step(current)
  }
  return ok(current)
}

/**
 * Moves a saved state's game part and entities up to the running version, one version at a time: at each, the `game`
 * step first, then the `world` step on what it gave, so a later version's step never runs before an earlier one's.
 */
export function moveSaveForward(
  steps: Steps,
  saved: SavedWorld,
  from: number,
  to: number,
  where: string,
): Result<SavedWorld> {
  if (from > to) return newerVersion(where)
  let { game, entities } = saved
  for (let version = from; version < to; version += 1) {
    const gameStep = steps.find((entry) => entry.part === 'game' && entry.from === version)?.step
    if (gameStep) game = gameStep(game)
    const worldStep = steps.find((entry) => entry.part === 'world' && entry.from === version)?.step as
      WorldStep | undefined
    if (worldStep) ({ game, entities } = worldStep({ game, entities }))
  }
  return ok({ game, entities })
}
