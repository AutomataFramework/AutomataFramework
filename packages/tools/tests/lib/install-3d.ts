import { spawnSync } from 'node:child_process'
import { mkdirSync, symlinkSync } from 'node:fs'
import { cli } from './tools.ts'
import { join } from 'node:path'

// Use the workspace packages in place of a registry install.
export async function install3D(folder: string) {
  const modules = join(folder, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  for (const name of ['3d', 'base-3d', 'build-3d', 'modern-3d', 'vintage-3d']) {
    symlinkSync(join(import.meta.dirname, '../../..', name), join(modules, name), 'junction')
  }
  const copy = spawnSync('node', ['figure.js'], { cwd: folder })
  if (copy.status !== 0) throw Error(copy.stderr.toString())
  const result = await cli(folder, ['environment', 'build', 'room'])
  if (result.code !== 0) throw Error(result.said)
}
