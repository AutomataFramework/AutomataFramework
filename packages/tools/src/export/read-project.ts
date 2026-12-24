import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type ContentFiles,
  type Json,
  type ProjectKinds,
  canonicalFiles,
  contentKey,
  canonicalize,
  coreKinds,
  parseJson,
  projectKinds,
  schemaFromJson,
} from '@automataframework/core'
import type { KindMap } from '../check-models/read-model.ts'
import { fileOf, messageFiles } from '../check-words/message-files.ts'
import { gameTexts } from './standard-form.ts'

/** Where the file with this key is. The words, extensions and saved states of a game lie beside `public/`. */
export const diskPath = (key: string): string =>
  /^(messages|extensions|tests\/states)\//.test(key) ? key : 'public/' + key

/** The game's files in their one form and newest format, and the kinds to check an edit with. */
export type Project = { files: ContentFiles; kinds: ProjectKinds }

function parsed(text: string | undefined): Json | undefined {
  const read = parseJson(text ?? '')
  return read.ok ? (read.value as Json) : undefined
}

/**
 * Reads the files that `automata.json` lists, the words and the notes for translators. A file that cannot be read is
 * left out, so no edit hits it.
 */
export function readProject(cwd: string, known: KindMap, raw = false): Project {
  const { texts } = gameTexts(cwd)
  const newest = { ...texts, ...(!raw && canonicalFiles(texts, known)) }
  const manifest = parsed(newest['automata.json']) as { kinds?: Record<string, string> } | undefined
  const own = Object.entries(manifest?.kinds ?? {}).flatMap(([name, path]) => {
    const shape = parsed(texts[path])
    delete newest[path] // The shape of a kind is not content of that kind.
    try {
      schemaFromJson(shape as object)
      return [[name, shape as object]]
    } catch {
      return []
    }
  })
  const kinds = projectKinds(known, Object.fromEntries(own))
  const files = new Map<string, Json>()
  for (const [key, text] of Object.entries(newest)) {
    const value = parsed(text)
    if (value !== undefined) files.set(key, value)
  }
  function discover(folder: string) {
    const directory = folder ? join(cwd, diskPath(folder + '/')) : join(cwd, 'public')
    if (!existsSync(directory)) return
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const key = folder ? folder + '/' + entry.name : entry.name
      if (entry.isDirectory() && !['built', 'messages', 'extensions', 'tests', 'public'].includes(key)) discover(key)
      if (!entry.isFile() || !key.endsWith('.json') || Object.hasOwn(texts, key) || !contentKey(key).ok) continue
      const value = parsed(readFileSync(join(directory, entry.name), 'utf8'))
      if (
        value &&
        typeof value === 'object' &&
        'format' in value &&
        'id' in value &&
        'kind' in value &&
        typeof value.kind === 'string' &&
        kinds.has(value.kind)
      )
        files.set(key, value)
    }
  }
  discover('')
  if (kinds.has('extension')) discover('extensions')
  if (kinds.has('testState')) discover('tests/states')
  for (const { area, name } of messageFiles(cwd).words) {
    const key = fileOf(area, name)
    const value = parsed(readFileSync(join(cwd, key), 'utf8'))
    if (value !== undefined) files.set(key, canonicalize(coreKinds.messages, value))
  }
  return { files, kinds }
}
