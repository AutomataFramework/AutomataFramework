import type { Problem } from '@automataframework/core'
import type { playerWords } from './player-words.ts'
import type { Loaded } from './words.ts'
import { playerProblems } from './contrast.ts'

type Flow = {
  players?: { least: number; most: number }
  screens: Record<string, { screen?: string; on: Record<string, unknown> }>
}

export function multiplayerProblems(
  files: Loaded[],
  warn: (message: string) => void,
  words: ReturnType<typeof playerWords>,
): Problem[] {
  let most = 1
  const problems: Problem[] = []
  for (const file of files) {
    if (file.kind !== 'flow') continue
    const { players, screens } = file.value as Flow
    if (!players) continue
    const report = (key: string, message: string, fix: string) => {
      const line = file.text.split('\n').findIndex((row) => row.includes(`"${key}"`))
      problems.push({ file: file.path, line: Math.max(1, line + 1), message, fix })
    }
    if (
      !Number.isInteger(players.least) ||
      !Number.isInteger(players.most) ||
      players.least < 1 ||
      players.most > 4 ||
      players.least > players.most
    ) {
      report('players', words.limits, words.bounds)
      continue
    }
    if (players.most === 1) continue
    most = Math.max(most, players.most)
    const joins = Object.entries(screens).filter(([, state]) => state.screen === 'join')
    if (!joins.length) report('players', words.join, words.add)
    for (const [name, state] of joins)
      for (const event of ['start', 'back'])
        if (state.on[event] === undefined) report(name, words.exit(name, event), words.target(event))
  }
  for (const file of files) {
    if (file.kind !== 'online') continue
    const { server, sameBrowser } = file.value as { server?: string; sameBrowser?: boolean }
    if (most < 2)
      problems.push({
        file: file.path,
        line: 1,
        message: 'Online play needs at least two places.',
        fix: 'Set "players.most" in the flow to 2, 3 or 4.',
      })
    if (!server && !sameBrowser)
      problems.push({
        file: file.path,
        line: 1,
        message: 'Online play needs a room server.',
        fix: 'Add "server" or set "sameBrowser" to true for a local demo.',
      })
  }
  return files
    .filter((file) => file.kind === 'theme')
    .reduce((found, file) => found.concat(playerProblems(file.path, file.text, file.value, most, warn)), problems)
}
