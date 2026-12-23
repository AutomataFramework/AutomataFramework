import { type ContentSet, type EnginePlan, type Extension, type Problem, planFor } from '@automataframework/core'
import type { Loaded } from '../check-words/words.ts'
import { codeFiles, gameFile, gameOf } from './code.ts'
import { playerProblems } from './player.ts'
import { requiredTraitProblems } from './required-traits.ts'
import { problemsOfSystems } from './systems.ts'
import { triggerProblems } from './triggers.ts'

type Given = {
  files: readonly Loaded[]
  extensions: readonly Extension[]
  /** Missing when the game's files have mistakes of their own. */
  content: ContentSet | undefined
  fix: boolean
  say(message: string): void
}

/** What the code registers, checked by itself and against the files that name it. */
export async function gameProblems(cwd: string, { files, extensions, content, fix, say }: Given): Promise<Problem[]> {
  const code = codeFiles(cwd)
  const game = await gameOf(cwd)
  const problems = game ? problemsOfSystems(game, code) : []
  let plan: EnginePlan | undefined
  if (game && !game.init && !problems.length) {
    try {
      plan = planFor(game)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return [{ file: gameFile, line: 1, message, fix: 'Change what the game or its modules list.' }]
    }
    problems.push(...requiredTraitProblems(cwd, plan, code, fix, say))
    if (content) problems.push(...(await playerProblems(cwd, game, content, code, say)))
  }
  return [...triggerProblems(files, extensions, plan?.events, code), ...problems]
}
