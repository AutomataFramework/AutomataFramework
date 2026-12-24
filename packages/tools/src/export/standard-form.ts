import { readFileSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative } from 'node:path'
import { type Problem, canonicalFiles, parseJson } from '@automataframework/core'
import type { KindMap } from '../check-models/read-model.ts'
import { fileOf, messageFiles } from '../check-words/message-files.ts'

/**
 * The text of `automata.json`, of each file and kind that it lists, and of the notes for translators, by path. A file
 * that is not there is left out. `placeOf` says where a path is from the project folder, because only notes lie beside
 * `public/`.
 */
export function gameTexts(cwd: string) {
  const folder = join(cwd, 'public')
  const texts: Record<string, string> = {}
  const notes = new Set(messageFiles(cwd).notes.map(({ area, name }) => fileOf(area, name)))
  const placeOf = (path: string) => (notes.has(path) ? path : 'public/' + path)
  function read(path: unknown): void {
    if (typeof path !== 'string') return
    const inside = relative(folder, join(folder, path))
    if (inside.startsWith('..') || isAbsolute(inside)) return
    try {
      // Git may check text out with Windows line ends. They are not a change that anyone made.
      texts[path] = readFileSync(join(cwd, placeOf(path)), 'utf8').replaceAll('\r\n', '\n')
    } catch {
      // The check says that it is not there.
    }
  }
  read('automata.json')
  const parsed = parseJson(texts['automata.json'] ?? '')
  const manifest = (parsed.ok ? parsed.value : undefined) as { content?: unknown; kinds?: unknown } | null | undefined
  for (const row of Array.isArray(manifest?.content) ? manifest.content : []) read(row?.path)
  for (const kind of Object.values(manifest?.kinds ?? {})) read(kind?.path ?? kind)
  for (const path of notes) read(path)
  return { texts, placeOf }
}

/** Each file whose text is not the one the tools write, on the first line that differs. */
export function formProblems(cwd: string, kinds: KindMap): Problem[] {
  const { texts, placeOf } = gameTexts(cwd)
  return Object.entries(canonicalFiles(texts, kinds)).map(([path, text]) => {
    const found = texts[path]!.split('\n')
    const wanted = text.split('\n')
    const longest = found.length > wanted.length ? found : wanted
    const line = longest.findIndex((_, index) => found[index] !== wanted[index]) + 1
    // A text that ends with a line end has nothing after it, and a file that lacks one differs after its last line.
    const last = found.at(-1) === '' ? found.length - 1 : found.length
    return {
      file: placeOf(path),
      line: Math.min(line, last),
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
  const { texts, placeOf } = gameTexts(cwd)
  const changed = Object.entries(canonicalFiles(texts, kinds))
  for (const [path, text] of changed) {
    writeFileSync(join(cwd, placeOf(path)), text)
    say(`Saved ${placeOf(path)} in the standard form.`)
  }
  return changed.length > 0
}
