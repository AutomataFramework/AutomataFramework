import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import {
  type Playable,
  type OrderProblem,
  type Problem,
  type Systems,
  orderProblemDetails,
} from '@automataframework/core'
import { importFresh } from '../lib/fresh-import.ts'

const file = 'src/game.ts'
type ListedSystems = NonNullable<Systems[keyof Systems]>

/** The first line (from 1) that `matches`, or line 1 when none does. */
const lineWhere = (lines: readonly string[], matches: (line: string) => boolean): number =>
  Math.max(lines.findIndex(matches), 0) + 1

const quoted = (name: string): string[] => [`'${name}'`, `"${name}"`, `\`${name}\``]

/**
 * The game's code: `src/game.ts` first, then every other code file under `src/`, imported or not, in name order, each
 * with its lines. A folder named like a code file is left out.
 */
function codeFiles(cwd: string): { file: string; lines: string[] }[] {
  const others = readdirSync(join(cwd, 'src'), { recursive: true, encoding: 'utf8' })
    .map((name) =>
      relative(cwd, join(cwd, 'src', name))
        .split('\\')
        .join('/'),
    )
    .filter((name) => /\.(ts|js|mts|mjs)$/.test(name) && name !== file && statSync(join(cwd, name)).isFile())
    .toSorted()
  return [file, ...others].map((name) => ({ file: name, lines: readFileSync(join(cwd, name), 'utf8').split('\n') }))
}

/**
 * Where the `nth` set of that name is made, `set('move', …)`, in `src/game.ts` or another code file; with fewer such
 * lines (two on one line), the first; else where its name is first written in `src/game.ts`, else line 1 there.
 */
function placeOfSet(
  code: { file: string; lines: string[] }[],
  name: string,
  nth: number,
): { file: string; line: number } {
  const made = code.flatMap(({ file: where, lines }) =>
    lines.flatMap((line, at) =>
      quoted(name).some((text) => line.includes(`set(${text}`) || line.includes(`group(${text}`))
        ? [{ file: where, line: at + 1 }]
        : [],
    ),
  )
  const found = made[nth - 1] ?? made[0]
  if (found !== undefined) return found
  const [game] = code
  return { file, line: lineWhere(game?.lines ?? [], (line) => quoted(name).some((text) => line.includes(text))) }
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

/** The fix that fits each kind of problem (a Strategy per kind), said once and naming the file to change. */
function fixFor(problem: OrderProblem, group: string, where: string): string {
  if (problem.kind === 'same-name') return `Give one of the two sets called "${problem.set}" another name in ${where}.`
  if (problem.kind === 'missing')
    return `Make a set called "${problem.other}" in the "${group}" group, or take "${problem.other}" out of the "before" or "after" of "${problem.set}", in ${where}.`
  return `${(problem.fix ?? 'Change the "before" or "after" of those sets.').replace(/\.$/, '')} in ${where}.`
}

/**
 * The game's systems and its modules: a group that is not a list, a set waiting on a set that is not there,
 * or sets that wait for each other in a loop, one plain sentence each, at the line where the set is made. A game with
 * no code yet, or code that does not load, has nothing to say here: `automata play` names those.
 */
export async function systemProblems(cwd: string): Promise<Problem[]> {
  const path = join(cwd, file)
  if (!existsSync(path)) return []
  let game: Playable<unknown> | undefined
  try {
    game = (await importFresh<{ game?: Playable<unknown> }>(path)).game
  } catch {
    return []
  }
  if (!game) return []
  const code = codeFiles(cwd)
  const lines = code[0]?.lines ?? []
  const problems: Problem[] = []
  const lists: Record<string, ListedSystems> = {}
  for (const [group, sets] of Object.entries(game.systems ?? {})) {
    if (Array.isArray(sets)) lists[group] = sets
    else
      problems.push({
        file,
        line: lineOfGroup(lines, group),
        message: `The "${group}" group is not a list of sets.`,
        fix: `Put its sets in square brackets in ${file}, like ${group}: [set('move', [moveAll])].`,
      })
  }
  let schedules: Record<string, OrderProblem[]> = {}
  if (!game.init) {
    try {
      schedules = orderProblemDetails({ ...game, systems: lists })
    } catch (error) {
      problems.push({
        file,
        line: lineWhere(lines, (line) => /\bmodules\s*:/.test(line)),
        message: error instanceof Error ? error.message : String(error),
        fix: 'Check the modules and systems in src/game.ts.',
      })
      return problems
    }
  }
  for (const [group, sets] of Object.entries(lists)) {
    if (!Object.hasOwn(schedules, group)) schedules[group] = legacyProblems(group, sets)
  }
  for (const [group, details] of Object.entries(schedules)) {
    for (const problem of details) {
      const { file: where, line } = placeOfSet(code, problem.set, problem.nth)
      problems.push({ file: where, line, message: problem.whatIsWrong, fix: fixFor(problem, group, where) })
    }
  }
  return problems
}

function legacyProblems(group: string, sets: ListedSystems) {
  const ordered = sets.map((entry, index) =>
    typeof entry === 'function'
      ? { name: '\0' + index, before: [], after: [] }
      : { name: entry.name, before: entry.before ?? [], after: entry.after ?? [] },
  )
  return orderProblemDetails(group, ordered)
}
