import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Game,
  type OrderProblem,
  type Problem,
  type SystemSet,
  orderProblemDetails,
} from '@automataframework/core'
import { importFresh } from '../../lib/fresh-import.ts'

const file = 'src/game.ts'

/** The first line (from 1) that `matches`, or line 1 when none does. */
const lineWhere = (lines: readonly string[], matches: (line: string) => boolean): number =>
  Math.max(lines.findIndex(matches), 0) + 1

const quoted = (name: string): string[] => [`'${name}'`, `"${name}"`, `\`${name}\``]

/**
 * Where the `nth` set of that name is made, `set('move', …)`; with fewer such lines (two on one line), the first; else
 * where its name is first written, else line 1.
 */
function lineOfSet(lines: readonly string[], name: string, nth: number): number {
  const made = lines.flatMap((line, at) => (quoted(name).some((text) => line.includes(`set(${text}`)) ? [at + 1] : []))
  const found = made[nth - 1] ?? made[0]
  if (found !== undefined) return found
  return lineWhere(lines, (line) => quoted(name).some((text) => line.includes(text)))
}

/** A name written so a pattern reads it letter for letter. */
const literally = (name: string): string => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The line of `group:` inside `systems`, not the game's own `update:` or `draw:` above it. Falls back to the `systems`
 * line, else line 1.
 */
function lineOfGroup(lines: readonly string[], group: string): number {
  const systemsAt = Math.max(
    lines.findIndex((line) => /\bsystems\s*:/.test(line)),
    0,
  )
  const pattern = new RegExp(`(^|[\\s{,'"\`])${literally(group)}['"\`]?\\s*:`)
  const found = lines.slice(systemsAt).findIndex((line) => pattern.test(line))
  return (found >= 0 ? found : 0) + systemsAt + 1
}

/** The fix that fits each kind of problem (a Strategy per kind). */
function fixFor(problem: OrderProblem, group: string): string {
  if (problem.kind === 'same-name') return `Give one of the two sets called "${problem.set}" another name in ${file}.`
  if (problem.kind === 'missing')
    return `Make a set called "${problem.other}" in the "${group}" group, or take "${problem.other}" out of the "before" or "after" of "${problem.set}", in ${file}.`
  return `Change the "before" or "after" of those sets in ${file}.`
}

/**
 * The game's systems as `src/game.ts` lists them: a group that is not a list, a set waiting on a set that is not there,
 * or sets that wait for each other in a loop, one plain sentence each, at the line where the set is made. A game with
 * no code yet, or code that does not load, has nothing to say here: `automata play` names those.
 */
export async function systemProblems(cwd: string): Promise<Problem[]> {
  const path = join(cwd, file)
  if (!existsSync(path)) return []
  let code: { game?: Game<unknown> }
  try {
    code = await importFresh<{ game?: Game<unknown> }>(path)
  } catch {
    return []
  }
  const lines = readFileSync(path, 'utf8').split('\n')
  const systems: Record<string, unknown> = code.game?.systems ?? {}
  return Object.entries(systems).flatMap(([group, sets]): Problem[] => {
    if (!Array.isArray(sets))
      return [
        {
          file,
          line: lineOfGroup(lines, group),
          message: `The "${group}" group is not a list of sets.`,
          fix: `Put its sets in square brackets in ${file}, like ${group}: [set('move', [moveAll])].`,
        },
      ]
    return orderProblemDetails(group, sets as readonly SystemSet<never>[]).map((problem) => ({
      file,
      line: lineOfSet(lines, problem.set, problem.nth),
      message: problem.message,
      fix: fixFor(problem, group),
    }))
  })
}
