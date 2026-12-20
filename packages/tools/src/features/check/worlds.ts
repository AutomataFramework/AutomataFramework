import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { LinkCheck } from '@automataframework/core'
import type { ZodType } from 'zod'

type WorldsModule = {
  worldKinds3D: Record<string, ZodType>
  worldComponents3D: Record<string, ZodType>
  worldLinks3D: readonly LinkCheck[]
}
export async function worldsFor(cwd: string): Promise<WorldsModule | undefined> {
  const name = '@automataframework/worlds'
  const folders = createRequire(join(cwd, 'package.json')).resolve.paths(name) ?? []
  const entry = folders
    .flatMap((folder) => ['dist/index.js', 'src/index.ts'].map((path) => join(folder, name, path)))
    .find((path) => existsSync(path))
  if (entry) return import(pathToFileURL(entry).href)
}
