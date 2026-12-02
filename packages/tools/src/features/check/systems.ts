import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { type Game, type Problem, type SystemSet, orderProblems } from '@automataframework/core'

/**
 * The game's systems as `src/game.ts` lists them: a set waiting on a set that is not there, or sets that wait for each
 * other in a loop, one plain sentence each. A game with no code yet, or code that does not load, has nothing to say
 * here: `automata play` names those.
 */
export async function systemProblems(cwd: string): Promise<Problem[]> {
  const file = join(cwd, 'src', 'game.ts')
  if (!existsSync(file)) return []
  let code: { game?: Game<unknown> }
  try {
    code = (await import(pathToFileURL(file).href)) as { game?: Game<unknown> }
  } catch {
    return []
  }
  const systems = code.game?.systems ?? {}
  return Object.entries(systems).flatMap(([group, sets]) =>
    orderProblems(group, (sets ?? []) as readonly SystemSet<never>[]).map((message) => ({
      file: 'src/game.ts',
      line: 1,
      message,
      fix: 'Change the "before" or "after" of those sets in src/game.ts.',
    })),
  )
}
