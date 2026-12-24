import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  type ContentFiles,
  type Json,
  type ProjectKinds,
  canonicalFiles,
  canonicalize,
  coreKinds,
  kindOf,
  parseJson,
  projectKinds,
  schemaFromJson,
  writeContent,
} from '@automataframework/core'
import type { KindMap } from '../check-models/read-model.ts'
import { gameTexts } from '../export/standard-form.ts'

/** Where the file with this key is. The words, extensions and saved states of a game lie beside `public/`. */
export const diskPath = (key: string): string =>
  /^(messages|extensions|tests\/states)\//.test(key) ? key : 'public/' + key

/** The game's files in their one form and newest format, and the kinds to check an edit with. */
export type Project = { files: ContentFiles; kinds: ProjectKinds }

function messageTexts(cwd: string): Record<string, string> {
  const folder = join(cwd, 'messages')
  if (!existsSync(folder)) return {}
  const names = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.json'))
  return Object.fromEntries(
    names.map((name) => ['messages/' + name.replaceAll('\\', '/'), readFileSync(join(folder, name), 'utf8')]),
  )
}

function parsed(text: string | undefined): Json | undefined {
  const read = parseJson(text ?? '')
  return read.ok ? (read.value as Json) : undefined
}

/** Reads the files that `automata.json` lists and the words. A file that cannot be read is left out, so no edit hits it. */
export function readProject(cwd: string, known: KindMap): Project {
  const texts = gameTexts(join(cwd, 'public'))
  const newest = { ...texts, ...canonicalFiles(texts, known) }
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
  for (const [key, text] of Object.entries(messageTexts(cwd))) {
    const value = parsed(text)
    const kind = value !== undefined && (kindOf(key, value, kinds) ?? coreKinds.messages)
    if (kind) files.set(key, canonicalize(kind, value))
  }
  return { files, kinds }
}

/** A file on disk that an edit would write over without having read it. It is not listed, or it has a mistake. */
export const unreadFile = (cwd: string, before: ContentFiles, after: ContentFiles): string | undefined =>
  [...after.keys()].find((key) => !before.has(key) && existsSync(join(cwd, diskPath(key))))

/**
 * Writes the files that differ and names them. The manifest goes last of these, so it never lists a file that is not
 * there yet, and files that are gone go after it.
 */
export function writeProject(cwd: string, { files, kinds }: Project, after: ContentFiles): string[] {
  /** Nothing for a file whose kind is not known. An edit can remove such a file or give it a kind, and never keeps it. */
  function textOf(key: string, value: Json): string | undefined {
    const kind = kindOf(key, value, kinds)
    return kind && writeContent(kind, value)
  }
  const changed = [...new Set([...files.keys(), ...after.keys()])].filter((key) => {
    const [old, value] = [files.get(key), after.get(key)]
    if (old === undefined || value === undefined) return true
    return old !== value && textOf(key, old) !== textOf(key, value)
  })
  const order = (key: string) => (after.has(key) ? Number(key === 'automata.json') : 2)
  for (const key of changed.toSorted((a, b) => order(a) - order(b))) {
    const path = join(cwd, diskPath(key))
    const value = after.get(key)
    if (value === undefined) rmSync(path)
    else {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, textOf(key, value)!)
    }
  }
  return changed.toSorted()
}
