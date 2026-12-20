import type { ZodType } from 'zod'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { type Manifest, type Problem, type Result } from '@automataframework/core'

type Asset = Manifest['assets'][number]
type Reader = (asset: Asset, bytes: Uint8Array) => Result<unknown>
async function sceneFor(cwd: string): Promise<{ readModel3D: Reader; camerasKind3D?: ZodType } | undefined> {
  const name = '@automataframework/3d'
  const folders = createRequire(join(cwd, 'package.json')).resolve.paths(name) ?? []
  const entry = folders
    .flatMap((folder) => ['dist/scene.js', 'src/scene.ts'].map((path) => join(folder, name, path)))
    .find((path) => existsSync(path))
  if (entry) return import(pathToFileURL(entry).href)
}
export async function cameraKindsFor(cwd: string): Promise<Record<string, ZodType>> {
  const schema = (await sceneFor(cwd))?.camerasKind3D
  return schema ? { cameras3D: schema } : {}
}
export async function modelProblems(cwd: string, value: Manifest, lineOf: (path: (string | number)[]) => number) {
  const problems: Problem[] = []
  if (!Array.isArray(value?.assets) || !value.assets.some((asset) => asset?.kind === 'model3D')) return problems
  const read = (await sceneFor(cwd))?.readModel3D
  for (const [index, asset] of value.assets.entries()) {
    if (asset?.kind !== 'model3D' || typeof asset.path !== 'string' || typeof asset.id !== 'string') continue
    const location = { file: 'automata.json', line: lineOf(['assets', index, 'path']) }
    let bytes: Uint8Array
    try {
      bytes = readFileSync(join(cwd, 'public', asset.path))
    } catch {
      problems.push({
        ...location,
        message: asset.path + ' is missing.',
        fix: 'Add the file or correct its path in automata.json.',
      })
      continue
    }
    if (!read) {
      problems.push({
        ...location,
        message: 'The game lists a model but has no 3D reader.',
        fix: 'Install @automataframework/3d beside the game.',
      })
      continue
    }
    const result = read(asset, bytes)
    if (!result.ok) for (const problem of result.problems) problems.push({ ...problem, ...location })
  }
  return problems
}
