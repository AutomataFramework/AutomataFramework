import { discover, syncIndex, extensionFolder } from './discover.ts'
import { nodeFolder } from '../lib/node-folder.ts'
import { placesFor } from '../lib/beside.ts'
import { checkPath, memoryFolder } from '@automataframework/core'
import { existsSync, realpathSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { importFresh } from '../lib/fresh-import.ts'
import type { Config, ToolModule } from '../lib/tool-module.ts'
import { validateBuilds } from '../lib/builds.ts'

export function figureFiles(cwd: string, folder = 'public') {
  const characters = placesFor(cwd, '@automataframework/characters').find(existsSync)
  const supplied = placesFor(characters ? realpathSync(characters) : cwd, '@automataframework/base-figures').find(
    existsSync,
  )
  let root = cwd
  if (folder)
    for (const segment of checkPath(folder).split('/')) {
      root = join(root, segment)
      if (lstatSync(root, { throwIfNoEntry: false })?.isSymbolicLink())
        throw Error('Folder paths cannot cross symbolic links')
    }
  return { project: nodeFolder(root), supplied: supplied ? nodeFolder(supplied) : memoryFolder() }
}

export function figureCommand(cwd: string, name: string, input: { path?: string }) {
  const path =
    name === 'figure check' ? input.path?.replaceAll('\\', '/').replace(/\/$/, '').replace(/^\.\//, '') : undefined
  if (
    path &&
    path !== '.' &&
    !path.endsWith('.json') &&
    (!/^[a-z][a-z0-9-]*$/.test(path) || existsSync(join(cwd, path)))
  ) {
    return { files: figureFiles(cwd, path + '/public'), values: { path: '.' } }
  }
  const local = path?.endsWith('.json') && !path.startsWith('public/')
  return { files: figureFiles(cwd, local ? '' : 'public'), values: path ? { path } : input }
}

export const packs = [
  {
    name: '@automataframework/world-builder',
    entry: 'index',
    groups: ['clip', 'environment', 'anatomy', 'asset', 'splats', 'inspect', 'measure'],
  },
  { name: '@automataframework/characters', entry: 'author', groups: ['figure', 'validate-template', 'sound'] },
]

export async function configuration(cwd: string, installed: readonly ToolModule[] = []) {
  const file = join(cwd, 'automata.config.ts')
  const on = discover(cwd)
  syncIndex(cwd, on)
  const tools = new Map(
    await Promise.all(
      [...on].map(async ([key, entry]) => {
        const source = entry.files.tools
        const loaded =
          source && (await importFresh<{ default: ToolModule }>(join(extensionFolder(cwd, key), source), cwd))
        if (source && (!loaded || !loaded.default?.name))
          throw Error(entry.id + ': export a default ToolModule from ' + source)
        return [key, loaded ? loaded.default : undefined] as const
      }),
    ),
  )
  const config = existsSync(file) ? (await importFresh<{ default: Partial<Config> }>(file, cwd)).default : undefined
  const modules: ToolModule[] = [
    ...[...tools.values()].filter((module) => module !== undefined),
    ...(config?.modules ?? packs),
  ]
  const builds = modules.flatMap((module) => module.builds ?? [])
  const owners = new Map<string, string>()
  function claim(type: string, name: string, owner: string) {
    const key = type + ' ' + name
    const previous = owners.get(key)
    if (previous !== undefined) throw Error(key + ' is declared by both ' + previous + ' and ' + owner + '.')
    owners.set(key, owner)
  }
  for (const module of modules) for (const step of module.builds ?? []) claim('Build step', step.name, module.name)
  const all = [...installed, ...modules]
  const adapters = all.flatMap((module) => {
    for (const adapter of module.adapters ?? []) claim('Asset adapter', adapter.name, module.name)
    return module.adapters ?? []
  })
  const targets = all.flatMap((module) => {
    for (const target of module.targets ?? []) {
      claim('Export target', target.id, module.name)
      if (target.tags.at(-1) !== target.id || target.tags.some((tag) => tag === 'debug' || tag === 'touch'))
        throw Error('List the build tags of ' + target.id + ' ending with its id, without touch or debug.')
    }
    return module.targets ?? []
  })
  validateBuilds(builds)
  return { modules, builds, targets, adapters, claim, on, tools }
}
