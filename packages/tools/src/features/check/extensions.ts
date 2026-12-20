import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseJson, type Extension } from '@automataframework/core'

export async function listedExtensions(cwd: string): Promise<Extension[]> {
  const manifest = join(cwd, 'public/automata.json')
  if (!existsSync(manifest)) return []
  const parsed = parseJson(readFileSync(manifest, 'utf8'))
  const names = parsed.ok && (parsed.value as { extensions?: unknown } | null)?.extensions
  if (!Array.isArray(names) || !names.length) return []
  let folder: string
  try {
    folder = dirname(createRequire(join(cwd, 'package.json')).resolve('@automataframework/extensions/package.json'))
  } catch {
    folder = fileURLToPath(new URL('../../../../extensions/', import.meta.url))
  }
  const entry = ['dist/entries/catalog.js', 'src/entries/catalog.ts']
    .map((file) => join(folder, file))
    .find((file) => existsSync(file))
  if (!entry) return []
  const { catalog } = (await import(pathToFileURL(entry).href)) as { catalog: Extension[] }
  return catalog.filter((extension) => names.includes(extension.name))
}
