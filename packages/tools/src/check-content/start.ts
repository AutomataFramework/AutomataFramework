import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { type Problem, parseJson } from '@automataframework/core'
import { atPicture, pixelProblems } from './check.ts'
import type { Loaded } from '../check-words/words.ts'

// An import of `run` from the 2d package, on one line or across a few.
const runImport = /import\s*\{[^}]*\brun\b[^}]*\}\s*from\s*['"]@automataframework\/2d['"]/

function sourceFiles(dir: string, under = ''): string[] {
  if (!existsSync(join(dir, under))) return []
  return readdirSync(join(dir, under), { withFileTypes: true }).flatMap((entry) => {
    const path = under ? `${under}/${entry.name}` : entry.name
    if (entry.isDirectory()) return sourceFiles(dir, path)
    return /\.(ts|js|mts|mjs|tsx|jsx)$/.test(entry.name) ? [path] : []
  })
}

/**
 * A game starts one way: `startGame` from the shell. 2d's old `run` is gone from what a game can import, so a file that
 * still imports it is named, with its line, and told what to write instead.
 */
export function startProblems(cwd: string): Problem[] {
  const pictures = pixelProblems(cwd, 'intake').map(atPicture)
  return pictures.concat(
    sourceFiles(cwd, 'src').flatMap((path) => {
      const text = readFileSync(join(cwd, path), 'utf8')
      const found = runImport.exec(text)
      if (!found) return []
      return [
        {
          file: path,
          line: text.slice(0, found.index).split('\n').length,
          message: 'It starts the game with run, which games no longer use.',
          fix: "Start it with startGame: import { startGame } from '@automataframework/shell', then startGame(game).",
        },
      ]
    }),
  )
}

type FlowState = { play?: unknown; hud?: unknown; screen?: string; on?: Record<string, unknown> }

export function playProblems(files: Loaded[]): Problem[] {
  const problems: Problem[] = []
  for (const file of files) {
    if (file.kind !== 'flow') continue
    const states = (file.value as { screens?: Record<string, FlowState> }).screens ?? {}
    if (!Object.values(states).some((state) => state.play === true || state.hud !== undefined))
      problems.push({
        file: file.path,
        line: 1,
        message: 'No state in the flow plays the game, so it can never start.',
        fix: 'Give the state that plays it "play": true.',
      })
    for (const [name, state] of Object.entries(states)) {
      if (state.screen !== 'new-game-plus' || state.on?.['new-game-plus'] !== undefined) continue
      const parsed = parseJson(file.text)
      problems.push({
        file: file.path,
        line: parsed.ok ? parsed.lineOf(['screens', name]) : 1,
        message: `"${name}" shows the new-game-plus screen but does not say where "new-game-plus" goes.`,
        fix: 'Add "new-game-plus" to its "on", with the state that plays.',
      })
    }
  }
  return problems
}
