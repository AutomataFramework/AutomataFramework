import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  type ContentSet,
  type GameDefinition,
  type Problem,
  type Simulation,
  createSimulation,
  engineFor,
  findSubject,
} from '@automataframework/core'
import { type CodeFile, gameFile, placeOfName } from './code.ts'

async function started(cwd: string, game: GameDefinition, content: ContentSet): Promise<Simulation | undefined> {
  try {
    const { plan } = await engineFor(game).build({ content, read: (path) => readFile(join(cwd, 'public', path)) })
    return createSimulation(plan, content, { players: 1, seed: 1 })
  } catch {
    return undefined // `automata play` says why a game does not start.
  }
}

/** Looks for the thing that the `player` line of `defineGame` names, in a game that has just started. */
export async function playerProblems(
  cwd: string,
  game: GameDefinition,
  content: ContentSet,
  code: readonly CodeFile[],
  say: (message: string) => void,
): Promise<Problem[]> {
  const { player } = game
  if (typeof player !== 'string') return []
  using simulation = await started(cwd, game, content)
  if (!simulation || findSubject(simulation, player)) return []
  const place = placeOfName(code, player) ?? { file: gameFile, line: 1 }
  if (player.includes('.'))
    return [
      {
        ...place,
        message: `No shared thing has "${player}" with a place.`,
        fix: 'Change the `player` line, or give that object x and y, position2D or position3D.',
      },
    ]
  say(
    `${place.file}, line ${place.line}: Nothing is called "${player}" when the game starts. An entity with that subjectName must come later.`,
  )
  return []
}
