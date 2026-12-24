import { readFileSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative } from 'node:path'
import { type Problem, canonicalFiles, parseJson } from '@automataframework/core'
import type { KindMap } from '../check-models/read-model.ts'

/** The text of `automata.json` and of each file and kind that it lists, by path. A file that is not there is left out. */
export function gameTexts(folder: string): Record<string, string> {
  const texts: Record<string, string> = {}
  function read(path: unknown): void {
    if (typeof path !== 'string') return
    const inside = relative(folder, join(folder, path))
    if (inside.startsWith('..') || isAbsolute(inside)) return
    try {
      // Git may check text out with Windows line ends. They are not a change that anyone made.
      texts[path] = readFileSync(join(folder, path), 'utf8').replaceAll('\r\n', '\n')
    } catch {
      // The check says that it is not there.
    }
  }
  read('automata.json')
  const parsed = parseJson(texts['automata.json'] ?? '')
  const manifest = (parsed.ok ? parsed.value : undefined) as { content?: unknown; kinds?: unknown } | null | undefined
  for (const row of Array.isArray(manifest?.content) ? manifest.content : []) read(row?.path)
  for (const kind of Object.values(manifest?.kinds ?? {})) read(kind?.path ?? kind)
  return texts
}

/** Each file whose text is not the one the tools write, on the first line that differs. */
export function formProblems(cwd: string, kinds: KindMap): Problem[] {
  const texts = gameTexts(join(cwd, 'public'))
  return Object.entries(canonicalFiles(texts, kinds)).map(([path, text]) => {
    const wanted = text.split('\n')
    const line = texts[path]!.split('\n').findIndex((found, index) => found !== wanted[index]) + 1
    return {
      file: 'public/' + path,
      line: Math.max(line, 1),
      message: 'This file is not in the standard form.',
      fix: 'Run `automata check --write` to save it that way.',
    }
  })
}

/**
 * Saves a game's files in the newest formats and the one form that every tool writes, each with its uid. A file that
 * cannot be read stays as it is, and the check says why. The answer is whether a file changed.
 */
export function saveStandardForm(cwd: string, kinds: KindMap, say: (line: string) => void): boolean {
  const folder = join(cwd, 'public')
  const changed = Object.entries(canonicalFiles(gameTexts(folder), kinds))
  for (const [path, text] of changed) {
    writeFileSync(join(folder, path), text)
    say(`Saved public/${path} in the standard form.`)
  }
  return changed.length > 0
}
