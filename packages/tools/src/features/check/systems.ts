import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Game, type Problem, type SystemSet, orderProblems } from '@automataframework/core'
import { importFresh } from '../../lib/fresh-import.ts'

const file = 'src/game.ts'

/** The first line (from 1) that `matches`, or line 1 when none does. */
const lineWhere = (lines: readonly string[], matches: (line: string) => boolean): number =>
  Math.max(lines.findIndex(matches), 0) + 1

const quoted = (name: string): string[] => [`'${name}'`, `"${name}"`, `\`${name}\``]

/** Where the set is made, `set('move', …)`, else where its name is first written, else line 1. */
function lineOfSet(lines: readonly string[], name: string): number {
  const made = lines.findIndex((line) => quoted(name).some((text) => line.includes(`set(${text}`)))
  if (made >= 0) return made + 1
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

/** The first set of `names` a sentence quotes: the one the maker should look at first. */
const firstSetIn = (message: string, names: ReadonlySet<string>): string | undefined =>
  [...message.matchAll(/"([^"]*)"/g)].map((match) => match[1] ?? '').find((name) => names.has(name))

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
    const listed = sets as readonly SystemSet<never>[]
    const names = new Set(listed.map((one) => one.name))
    return orderProblems(group, listed).map((message) => {
      const name = firstSetIn(message, names)
      return {
        file,
        line: name === undefined ? 1 : lineOfSet(lines, name),
        message,
        fix: `Change the "before" or "after" of those sets in ${file}.`,
      }
    })
  })
}
