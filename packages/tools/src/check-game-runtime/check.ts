import { groupNotes } from '../check-content/groups.ts'
import { tileNotes } from './tiles.ts'
import { monitorProblems } from '../extension-checks/monitors.ts'
import type { Enabled } from '../extensions/index-source.ts'
import { animationProblems } from './animation.ts'
import {
  type ContentSet,
  type EnginePlan,
  type Extension,
  type Problem,
  gameFromPlan,
  planFor,
} from '@automataframework/core'
import type { Loaded } from '../check-words/words.ts'
import { codeFiles, gameFile, gameOf } from '../check-game-state/code.ts'
import { determinismProblems } from '../check-game-state/determinism.ts'
import { playerProblems } from '../check-game-state/player.ts'
import { requiredTraitProblems } from '../check-game-state/required-traits.ts'
import { problemsOfSystems } from './systems.ts'
import { testStateProblems } from '../check-game-state/test-states.ts'
import { triggerProblems } from './triggers.ts'

type Given = {
  on: Enabled
  gameId: string
  files: readonly Loaded[]
  extensions: readonly Extension[]
  /** Missing when the game's files have mistakes of their own. */
  content: ContentSet | undefined
  fix: boolean
  say(message: string): void
}

/** What the code registers, checked by itself and against the files that name it. */
export async function gameProblems(
  cwd: string,
  { files, extensions, content, fix, say, gameId, on }: Given,
): Promise<Problem[]> {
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
    const standalone = plan.moduleNames.includes('2d') && !plan.moduleNames.includes('3d')
    if (content && plan.moduleNames.includes('light2D')) await tileNotes(cwd, files, say, !standalone)
    if (plan.moduleNames.includes('2d') && content) {
      for (const file of files) if (file.kind === 'scene2D') groupNotes(file, say, standalone)
    }
    if (standalone && !plan.moduleNames.includes('light2D')) {
      if (files.some((file) => file.kind === 'scene2D' && /"occluder2D"\s*:/.test(file.text)))
        say('Note: occluder2D casts no shadow. Add lightModule2D() or module3D with a look to enable shadows.')
      const lit = /\bshading\s*:\s*['"]lit['"]/
      if (
        code.some(({ lines }) => lit.test(lines.join('\n'))) ||
        files.some((file) => file.kind === 'scene2D' && file.text.match(/"shading"\s*:\s*"lit"/))
      )
        say('Note: Drawing a lit sprite unlit. Add lightModule2D() or module3D with a look to light the stage.')
    }
    problems.push(...requiredTraitProblems(cwd, plan, code, fix, say))
    if (content) problems.push(...(await playerProblems(cwd, game, content, code, say)))
  }
  const playable = game?.init ? game : game && plan ? gameFromPlan(game, plan) : undefined
  problems.push(...testStateProblems(cwd, playable, plan, gameId))
  return [
    ...determinismProblems(code),
    ...monitorProblems(cwd, on, code, game && 'modules' in game ? game.modules : undefined),
    ...animationProblems(files, plan, say),
    ...triggerProblems(files, extensions, plan?.events, code),
    ...problems,
  ]
}
