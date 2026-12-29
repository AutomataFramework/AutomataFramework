import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Playable } from '@automataframework/core'
import { importFresh } from '../lib/fresh-import.ts'
import { sourceFiles, type CodeFile } from '../lib/code-files.ts'
export type { CodeFile }
export const gameFile = 'src/game.ts'

/** The game that `src/game.ts` exports. Without one that loads there is nothing to check: `automata play` says why. */
export async function gameOf(cwd: string): Promise<Playable<unknown> | undefined> {
  const path = join(cwd, gameFile)
  if (!existsSync(path)) return undefined
  try {
    return (await importFresh<{ game?: Playable<unknown> }>(path)).game
  } catch {
    return undefined
  }
}

/** The first line (from 1) that `matches`, or line 1 when none does. */
export const lineWhere = (lines: readonly string[], matches: (line: string) => boolean): number =>
  Math.max(lines.findIndex(matches), 0) + 1

export const quoted = (name: string): string[] => [`'${name}'`, `"${name}"`, `\`${name}\``]

/**
 * The game's code: `src/game.ts` first, then every other code file under `src/`, imported or not, in name order, each
 * with its lines. A folder named like a code file is left out.
 */
export function codeFiles(cwd: string): CodeFile[] {
  return sourceFiles(cwd, join(cwd, 'src')).toSorted(
    (left, right) => Number(right.file === gameFile) - Number(left.file === gameFile),
  )
}

/** Where the code first writes this name as text. */
export function placeOfName(code: readonly CodeFile[], name: string): { file: string; line: number } | undefined {
  for (const { file, lines } of code) {
    const index = lines.findIndex((line) => quoted(name).some((text) => line.includes(text)))
    if (index >= 0) return { file, line: index + 1 }
  }
  return undefined
}
