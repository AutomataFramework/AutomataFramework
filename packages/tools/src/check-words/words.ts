import { issuesToProblems } from '../lib/issues-to-problems.ts'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  coreKinds,
  jsonKeyRow,
  type Manifest,
  type Problem,
  type Extension,
  type Path,
  parseJson,
} from '@automataframework/core'
import { findShell } from '../check-models/packages/shell.ts'
import { fileOf, messageFiles } from './message-files.ts'
import { readNotes } from './notes.ts'
import { type LanguageFile, translationProblems } from './translations.ts'

/** A content file's text and its checked value, by its path under `public/`. */
export type Loaded = { path: string; kind: string; text: string; value: unknown }

// The fields of the shell's screen, HUD, flow and credits files that name a word (`padLabel`: a drop-down's heading
// once a pad is in use).
const wordFields = new Set(['label', 'padLabel', 'title', 'above', 'words', 'ask', 'role'])
const wordKinds = new Set(['screen', 'hud', 'flow', 'credits'])

function namedWords(value: unknown, found: Set<string>): Set<string> {
  if (Array.isArray(value)) for (const item of value) namedWords(item, found)
  else if (value && typeof value === 'object')
    for (const [key, item] of Object.entries(value)) {
      if (wordFields.has(key) && typeof item === 'string') found.add(item)
      else if (key !== 'gaps') namedWords(item, found)
    }
  return found
}

/**
 * The words the shell brings with it (Back, Settings, Paused and the rest), by name: a screen may name them without the
 * game writing them. Read from the shell installed beside the game, else the one next to these tools; none when the
 * game has no shell.
 */
function shellWords(cwd: string): Set<string> {
  const shell = findShell(cwd)
  const file = shell === undefined ? '' : join(shell, 'messages/en.json')
  if (!existsSync(file)) return new Set()
  return new Set(Object.keys(JSON.parse(readFileSync(file, 'utf8')) as object).filter((k) => !k.startsWith('$')))
}

/** Compare all languages in each area. Screens and extensions look up names in the first language. */
export function wordProblems(
  cwd: string,
  manifest: Manifest,
  files: Loaded[],
  extensions: readonly Extension[],
): Problem[] {
  const named = files.filter((f) => wordKinds.has(f.kind))
  for (const file of files) {
    for (const extension of extensions) {
      const labels = Array.from(extension.check?.words?.(file) ?? [], (words) => ({ words }))
      if (labels.length) named.push({ ...file, value: labels })
    }
  }
  const folder = join(cwd, 'messages')
  if (
    !extensions.some((one) => one.check?.messages) &&
    !existsSync(folder) &&
    named.every((f) => namedWords(f.value, new Set()).size === 0)
  )
    return tipProblems(files, new Map(), manifest.languages[0] ?? 'en')
  const problems: Problem[] = []
  const listed = new Set(manifest.languages)
  const { words: found, notes } = messageFiles(cwd)
  for (const { area, name: language } of found)
    if (!listed.has(language))
      problems.push({
        file: fileOf(area, language),
        line: 1,
        message: `These words are in "${language}", which public/automata.json does not list.`,
        fix: `Add "${language}" to its "languages", or take the file out.`,
      })
  // With no `messages/`, the game names only the shell's own words, which need no file of the game's. The top of
  // `messages/` is an area like the others, and the one a game's words must be in when no area holds them.
  const held = [...new Set(found.filter((file) => listed.has(file.name)).map((file) => file.area))]
  // Notes alone are no area either.
  const onlyNotes = found.length === 0 && notes.length > 0
  const areas = existsSync(folder) && !onlyNotes ? (held.length > 0 ? held : ['']) : []
  const [first] = manifest.languages
  // Each area's words, by language; then every area's words in the first language, by word, for a name in two areas.
  const words = new Map<string, LanguageFile>()
  for (const area of areas)
    for (const language of manifest.languages) {
      const file = fileOf(area, language)
      try {
        const parsed = parseJson(readFileSync(join(cwd, file), 'utf8'))
        if (!parsed.ok) throw Error()
        const result = coreKinds.messages.schema.safeParse(parsed.value)
        if (result.success) words.set(file, { texts: result.data, lineOf: parsed.lineOf })
        else {
          const { line, path } = issuesToProblems(file, result.error.issues.slice(0, 1), parsed.lineOf)[0]!
          const key = path[0]
          const invalid = typeof key === 'string' && (parsed.value as Record<string, unknown>)[key]
          problems.push({
            file,
            line,
            message: 'The words for "' + language + '" need a text or a list of variants.',
            fix:
              invalid !== null && typeof invalid === 'object'
                ? `Write "${key}" as a list of variants. Give each variant a "match" object with a selector and a category, such as "count=other".`
                : 'Give each variant a match with words for each case.',
          })
        }
      } catch {
        problems.push({
          file,
          line: 1,
          message: `The words for "${language}" are missing or are not plain JSON.`,
          fix: `Make ${file} hold every word, like { "play": "Play" }.`,
        })
      }
    }
  const base = new Map<string, string>()
  for (const area of areas) {
    const file = fileOf(area, first ?? '')
    const own = words.get(file)?.texts
    if (!own) continue
    for (const key of Object.keys(own).filter((name) => !name.startsWith('$'))) {
      const other = base.get(key)
      if (other === undefined) base.set(key, file)
      else
        problems.push({
          file: other,
          line: jsonKeyRow(readFileSync(join(cwd, other), 'utf8'), key),
          message: `The word "${key}" is also in ${file}, and only one can show.`,
          fix: 'Give one of them another name.',
        })
    }
  }
  const translations = new Map<string, string>()
  for (const [key, path] of base) {
    const text = words.get(path)?.texts[key]
    if (typeof text === 'string') translations.set(key, text)
  }
  const written = new Set(base.keys())
  for (const file of files)
    for (const extension of extensions) {
      const issues = extension.check?.messages?.(file, written, first ?? 'en', translations)
      if (!issues?.length) continue
      const parsed = parseJson(file.text)
      for (const { path, message, fix } of issues)
        problems.push({ file: file.path, line: parsed.ok ? parsed.lineOf(path) : 1, message, fix })
    }
  // The shell also gives every game `gameName`, the name in automata.json, so a screen may name it unwritten.
  const brought = new Set([...shellWords(cwd), 'gameName'])
  // A screen's words are looked for in every area together, once each area's words in the first language are read.
  const firstRead = areas.every((area) => words.has(fileOf(area, first ?? '')))
  if (firstRead)
    for (const f of named)
      for (const word of namedWords(f.value, new Set()))
        if (!base.has(word) && !brought.has(word))
          problems.push({
            file: f.path,
            line: wordLine(f.text, word),
            message: `It names the word "${word}", which is not in messages/${first}.json or an area of it.`,
            fix: `Add "${word}" to messages/${first}.json and every other language, or use a word that is there.`,
          })
  for (const file of files.filter((entry) => entry.kind === 'hud')) {
    const parsed = parseJson(file.text)
    if (!parsed.ok) continue
    const { items } = file.value as { items: { choices?: string[] }[] }
    for (const [index, item] of items.entries())
      for (const [choice, name] of (item.choices ?? []).entries())
        for (const language of listed) {
          const translated = areas.some((area) => {
            const text = words.get(fileOf(area, language))?.texts[name]
            return typeof text === 'string' && text.length > 0
          })
          if (!translated && !brought.has(name))
            problems.push({
              file: file.path,
              line: parsed.lineOf(['items', index, 'choices', choice]),
              message: `The HUD choice "${name}" is missing in "${language}".`,
              fix: `Add "${name}" to messages/${language}.json or its area, or remove it from "choices".`,
            })
        }
  }
  const read = [...words.values()]
  const texts = new Set(read.flatMap((language) => Object.keys(language.texts)).filter((name) => !name.startsWith('$')))
  const everyRead = read.length === areas.length * listed.size
  const checked = readNotes(cwd, notes, everyRead ? texts : undefined)
  problems.push(...checked.problems)
  for (const area of areas) problems.push(...translationProblems(area, manifest.languages, words, checked.plurals))
  problems.push(...tipProblems(files, base, first ?? 'en'))
  return problems
}

function wordLine(text: string, word: string): number {
  const parsed = parseJson(text)
  if (!parsed.ok) return jsonKeyRow(text, word)
  function locate(value: unknown, path: Path): Path | undefined {
    if (!value || typeof value !== 'object') return
    for (const [key, child] of Object.entries(value)) {
      const next = [...path, key]
      if (key === 'words' && child === word) return next
      const found = locate(child, next)
      if (found) return found
    }
  }
  const path = locate(parsed.value, [])
  return path ? parsed.lineOf(path) : jsonKeyRow(text, word)
}

/** A page file's `loadingTips`: never empty, and each a word the game wrote itself (row 9-t). */
function tipProblems(files: Loaded[], written: ReadonlyMap<string, string>, first: string): Problem[] {
  return files
    .filter((f) => f.kind === 'page')
    .flatMap((f) => {
      const tips = (f.value as { loadingTips?: unknown }).loadingTips
      if (!Array.isArray(tips)) return []
      if (tips.length === 0)
        return [
          {
            file: f.path,
            line: jsonKeyRow(f.text, 'loadingTips'),
            message: '"loadingTips" lists no tips.',
            fix: "Name at least one of the game's words in it, or take it out.",
          },
        ]
      return tips
        .filter((tip): tip is string => typeof tip === 'string' && !written.has(tip))
        .map((tip) => ({
          file: f.path,
          line: jsonKeyRow(f.text, tip),
          message: `The tip "${tip}" is not a word the game wrote.`,
          fix: `Add "${tip}" to messages/${first}.json and every other language.`,
        }))
    })
}
