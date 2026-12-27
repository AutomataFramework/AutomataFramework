import { existsSync, realpathSync, readFileSync, statSync } from 'node:fs'
import { join, isAbsolute, relative, resolve, sep } from 'node:path'
import { z } from 'zod'
import { readContent, resolvePalette, type ContentKind } from '@automataframework/core'

export const listing = z.object({ content: z.array(z.object({ kind: z.string(), id: z.string(), path: z.string() })) })

export function inside(root: string, path: string) {
  const target = realpathSync(resolve(root, path))
  const name = relative(root, target)
  if (name === '..' || name.startsWith('..' + sep) || isAbsolute(name)) throw new Error()
  return target
}

export function read(root: string, path: string) {
  const target = inside(root, path)
  if (!target.endsWith('.json') || !statSync(target).isFile()) throw new Error()
  return readFileSync(target, 'utf8')
}

export function listed<Value extends { id: string }>(directory: string, kind: ContentKind<Value>, id: string): Value {
  const root = realpathSync(directory)
  const { content } = listing.parse(JSON.parse(read(root, 'automata.json')))
  const entry = content.find((row) => row.kind === kind.name && row.id === id)
  if (!entry) throw Error()
  const result = readContent(kind, JSON.parse(read(root, entry.path)), { file: entry.path })
  if (!result.ok || result.value.id !== id) throw Error()
  return result.value
}

export function listedPalette(directory: string, name: string, preset: readonly string[]) {
  try {
    const root = realpathSync(directory)
    return resolvePalette(name, preset, (path) => JSON.parse(read(root, path)))
  } catch {
    throw Error('Cannot read palette "' + name + '". Check its file and listing in automata.json.')
  }
}

export function publicFolder(cwd: string) {
  return join(cwd, 'public')
}

export function projectRoot(directory: string) {
  return existsSync(join(directory, 'automata.json')) ? realpathSync(directory) : undefined
}

export function modelBytes(root: string, path: string) {
  return readFileSync(inside(root, path))
}

function suppliedFile(path: string) {
  return new URL(import.meta.resolve('@automataframework/base-figures/' + path))
}

export function suppliedTemplate(path: string) {
  return JSON.parse(readFileSync(suppliedFile(path), 'utf8')) as unknown
}

export function suppliedModel(path: string, prepared?: Uint8Array) {
  const url = suppliedFile(path)
  return { bytes: prepared ?? readFileSync(url), source: readFileSync(new URL('../SOURCE.md', url), 'utf8') }
}
