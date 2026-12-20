import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Path, Problem } from '@automataframework/core'
import type { ZodType } from 'zod'

type PhysicsModule = {
  physicsKinds3D: Record<string, ZodType> & Record<'physics3D' | 'movement3D', ZodType>
  physicsComponents3D: Record<string, ZodType>
  physicsProblems3D(
    scene: unknown,
    resolved: unknown,
    layers: string[],
    file: string,
    lineOf: (path: Path) => number,
  ): Problem[]
}
export async function physicsFor(cwd: string): Promise<PhysicsModule | undefined> {
  const name = '@automataframework/physics'
  const folders = createRequire(join(cwd, 'package.json')).resolve.paths(name) ?? []
  const entry = folders
    .flatMap((folder) => ['dist/kinds.js', 'src/kinds.ts'].map((path) => join(folder, name, path)))
    .find((path) => existsSync(path))
  if (entry) return import(pathToFileURL(entry).href)
}
