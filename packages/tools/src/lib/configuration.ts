import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { importFresh } from './fresh-import.ts'
import { defineTools, type Config } from './tool-module.ts'
import { validateBuilds } from './builds.ts'
export const packs = [
  {
    name: '@automataframework/build-3d',
    entry: 'index',
    groups: ['environment', 'anatomy', 'asset', 'splats', 'inspect', 'measure'],
  },
  { name: '@automataframework/characters-3d', entry: 'author', groups: ['figure', 'validate-template'] },
]

export async function configuration(cwd: string) {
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
  validateBuilds(builds)
  return { modules, builds, claim }
}
