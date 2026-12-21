import { cpSync } from 'node:fs'
import { join } from 'node:path'
import { makeAssets } from '../../packages/sample-3d/make-assets.ts'
import { bakeModel3D } from '../../packages/3d/src/bake.ts'

export function prepareYard(folder: string) {
  cpSync(join(import.meta.dirname, '../../packages/sample-3d/public'), folder, { recursive: true })
  makeAssets(folder, bakeModel3D)
}
