import { discover } from '../../extensions/discover.ts'
import { uidProblems } from '../uid.ts'
import { writtenPath } from '../location.ts'
import { atPicture, pixelProblems } from '../check.ts'
import { modelProblems } from '../../check-models/models.ts'
import type { KindMap } from '../../check-models/read-model.ts'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  editDistance,
  addExtensionMessage,
  type Extension,
  type Manifest,
  type Problem,
  parseJson,
  readContent,
} from '@automataframework/core'
import type { Loaded } from '../../check-words/words.ts'

async function catalogFor(cwd: string): Promise<Extension[]> {
  let root: string
  try {
    root = dirname(createRequire(join(cwd, 'package.json')).resolve('@automataframework/extensions/package.json'))
  } catch {
    root = fileURLToPath(new URL('../../../../extensions/', import.meta.url))
  }
  const entry = ['dist/entries/catalog.js', 'src/entries/catalog.ts']
    .map((path) => join(root, path))
    .find((path) => existsSync(path))
  if (!entry) return []
  return (await import(pathToFileURL(entry).href)).catalog
}

/** The checked value of a file, read forward from an older format. `undefined`: it has a mistake. */
function checkedValue(source: KindMap[string], data: unknown): unknown {
  if ('safeParse' in source) return source.safeParse(data).data
  const read = readContent(source, data)
  return read.ok ? read.value : undefined
}

export async function extensionsFor(cwd: string, readCatalog = catalogFor) {
  const catalog = [...(await readCatalog(cwd))]
  for (const name of discover(cwd).keys()) if (!name.startsWith('./')) catalog.push({ name })
  const extensions: Extension[] = []
  const problems: Problem[] = pixelProblems(join(cwd, 'public')).map(atPicture)
  let missing = catalog
  const result = {
    extensions,
    problems,
    listedAssets: new Set<string>(),
    content: undefined as Manifest['content'] | undefined,
    inspect(file: string, text: string) {
      if (!Array.isArray(result.content) || file === 'automata.json') return
      const kind = result.content.find((entry) => entry?.path === file)?.kind
      if (typeof kind !== 'string') return
      const parsed = parseJson(text)
      if (!parsed.ok) return
      problems.push(...uidProblems(file, parsed.value, parsed.lineOf))
      function inspectAction(name: string, line: number) {
        const owner = missing.find(
          (one) => Object.hasOwn(one.actions ?? {}, name) || one.prefixes?.some((prefix) => name.startsWith(prefix)),
        )
        if (owner)
          problems.push({
            file,
            line,
            message: `"${name}" needs the "${owner.name}" extension.`,
            fix: addExtensionMessage(owner.name),
          })
      }
      if (kind !== 'hud' && kind !== 'select' && kind !== 'rules') {
        for (const extension of extensions) {
          const inspect = extension.check?.customActions
          if (!inspect) continue
          const source = extension.kinds?.[kind]
          const value = source && checkedValue(source, parsed.value)
          if (value === undefined) continue
          for (const { path, action } of inspect({ path: file, kind, value }))
            inspectAction(action.name, parsed.lineOf(writtenPath(parsed.value, [...path, 'name'])))
        }
        return
      }
      const field = kind === 'hud' ? 'items' : kind === 'select' ? 'tabs' : 'rules'
      const rows = (parsed.value as Record<string, unknown>)?.[field]
      if (!Array.isArray(rows)) return
      for (const [index, row] of rows.entries()) {
        if (kind === 'rules') {
          for (const branch of ['then', 'else'])
            if (Array.isArray(row?.[branch]))
              for (const [position, action] of row[branch].entries()) {
                if (action?.type !== 'custom' || typeof action.name !== 'string') continue
                inspectAction(action.name, parsed.lineOf([field, index, branch, position, 'name']))
              }
        } else {
          const owner = missing.find((one) =>
            Object.hasOwn((kind === 'hud' ? one.hudItems : one.tabs) ?? {}, row?.type),
          )
          if (owner)
            problems.push({
              file,
              line: parsed.lineOf([field, index, 'type']),
              message: `A "${row.type}" ${kind === 'hud' ? 'item' : 'tab'} needs the "${owner.name}" extension.`,
              fix: addExtensionMessage(owner.name),
            })
        }
      }
    },
  }
  const file = 'automata.json'
  let text: string
  try {
    text = readFileSync(join(cwd, 'public', file), 'utf8')
  } catch {
    return result
  }
  const parsed = parseJson(text)
  if (!parsed.ok) return result
  const manifest = parsed.value as Manifest
  problems.push(...uidProblems(file, manifest, parsed.lineOf))
  result.content = manifest?.content
  if (Array.isArray(manifest?.assets))
    for (const asset of manifest.assets)
      if (asset?.kind === 'sound' && typeof asset.path === 'string') result.listedAssets.add(asset.path)
      else if (asset?.kind === 'model3D' && typeof asset.path === 'string') {
        result.listedAssets.add(asset.path)
        if (asset.role === 'figure') result.listedAssets.add(asset.path.replace(/\.glb$/, '.splat.glb'))
      }
  problems.push(...(await modelProblems(cwd, manifest, parsed.lineOf)))
  const names = manifest?.extensions ?? []
  if (!Array.isArray(names) || !names.every((name) => typeof name === 'string')) return result
  for (const [index, name] of names.entries()) {
    if (name.startsWith('!')) continue
    const line = parsed.lineOf(['extensions', index])
    if (!catalog.length) {
      problems.push({
        file,
        line,
        message: 'The game lists extensions, but @automataframework/extensions is not installed.',
        fix: "Add @automataframework/extensions to the game's package.json.",
      })
      return result
    }
    const extension = catalog.find((one) => one.name === name)
    if (extension) {
      if (extensions.includes(extension)) continue
      extensions.push(extension)
    } else {
      const options = catalog.map((one) => one.name)
      const close = options.filter((option) => editDistance(name, option) <= 2)
      problems.push({
        file,
        line,
        message: `"${name}" is not an extension.`,
        fix: close.length === 1 ? `Did you mean "${close[0]}"?` : 'Use one of: ' + options.join(', '),
      })
    }
  }
  if (problems.length || !Array.isArray(manifest?.content)) return result

  missing = catalog.filter((one) => !extensions.includes(one))
  for (const [index, entry] of manifest.content.entries()) {
    if (typeof entry?.kind !== 'string' || typeof entry.path !== 'string') continue
    const owner = missing.find((one) => Object.hasOwn(one.kinds ?? {}, entry.kind))
    if (owner)
      problems.push({
        file,
        line: parsed.lineOf(['content', index, 'kind']),
        message: `"${entry.kind}" files need the "${owner.name}" extension.`,
        fix: addExtensionMessage(owner.name),
      })
  }
  return result
}

export function fileProblems(files: Loaded[], manifest: Manifest, extensions: Extension[]): Problem[] {
  return extensions
    .flatMap((one) => one.check?.files?.(files, manifest) ?? [])
    .map(({ file, path, message, fix }) => {
      const parsed = parseJson(files.find((found) => found.path === file)!.text)
      return { file, line: parsed.ok ? parsed.lineOf(writtenPath(parsed.value, path)) : 1, message, fix }
    })
}
