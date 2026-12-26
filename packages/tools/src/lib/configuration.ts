import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { importFresh } from './fresh-import.ts'
import { defineTools, type Config, type ToolModule } from './tool-module.ts'
import { validateBuilds } from './builds.ts'
export const packs = [
  {
    name: '@automataframework/build-3d',
    entry: 'index',
    groups: ['environment', 'anatomy', 'asset', 'splats', 'inspect', 'measure'],
  },
  { name: '@automataframework/characters-3d', entry: 'author', groups: ['figure', 'validate-template'] },
]

export async function configuration(cwd: string, installed: readonly ToolModule[] = []) {
  const file = join(cwd, 'automata.config.ts')
  const { modules } = existsSync(file)
    ? (await importFresh<{ default: Config }>(file, cwd)).default
    : defineTools({ modules: packs })
  const builds = modules.flatMap((module) => module.builds ?? [])
  const owners = new Map<string, string>()
  function claim(type: string, name: string, owner: string) {
    const key = type + ' ' + name
    const previous = owners.get(key)
    if (previous !== undefined) throw Error(key + ' is declared by both ' + previous + ' and ' + owner + '.')
    owners.set(key, owner)
  }
  for (const module of modules) for (const step of module.builds ?? []) claim('Build step', step.name, module.name)
  const targets = [...installed, ...modules].flatMap((module) => {
    for (const target of module.targets ?? []) {
      claim('Export target', target.id, module.name)
      if (target.tags.at(-1) !== target.id || target.tags.some((tag) => tag === 'debug' || tag === 'touch'))
        throw Error('List the build tags of ' + target.id + ' ending with its id, without touch or debug.')
    }
    return module.targets ?? []
  })
  validateBuilds(builds)
  return { modules, builds, targets, claim }
}
