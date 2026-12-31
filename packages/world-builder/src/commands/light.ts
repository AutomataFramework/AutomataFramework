import { sceneStrokes } from '../light/paint/scene.ts'
import { validatePlacements } from '../asset-place/place.ts'
import { failure } from './failure.ts'
import { existsSync, lstatSync, readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { Result } from '@automataframework/core'
import { z } from 'zod'
import { coarseBakeProfile } from '../environment/build.ts'
import { bakeLight } from '../light-bake/bake.ts'

const missing = () => failure('Build the sector geometry before baking light.')

const planId = z.string().regex(/^[a-z][a-z0-9-]*$/)
const input = z.object({ id: planId.optional().describe('The built sector plan to light.') })
export const environmentLight = {
  name: 'environment light',
  tool: 'environment_light',
  summary: 'Bake light again from built sector geometry.',
  input,
  async run({ id }: z.infer<typeof input>, io: { cwd: string; say(line: string): void }): Promise<Result<string[]>> {
    const root = join(io.cwd, 'public')
    const built = join(root, 'built')
    try {
      if (!lstatSync(root).isDirectory() || !lstatSync(built).isDirectory()) return missing()
      const manifest = join(root, 'automata.json')
      if (!id && !lstatSync(manifest).isFile()) return missing()
      const ids: string[] = id
        ? [id]
        : JSON.parse(readFileSync(manifest, 'utf8'))
            .content.filter((entry: { kind: string }) => entry.kind === 'sectors3D')
            .map((entry: { id: string }) => entry.id)
      if (!ids.length) return missing()
      for (const name of ids) {
        if (!planId.safeParse(name).success) return missing()
        const folder = join(built, name)
        if (!lstatSync(folder).isDirectory()) return missing()
        function read(file: string) {
          const path = join(folder, file)
          if (!lstatSync(path).isFile()) throw Error()
          return readFileSync(path)
        }
        const world = JSON.parse(read('world.json').toString())
        if (world.id !== name || !/^[a-f0-9]{64}$/.test(world.revision)) return missing()
        const shell = read('shell.glb')
        const anatomy = existsSync(join(folder, 'anatomy.glb')) ? read('anatomy.glb') : undefined
        const placed = existsSync(join(folder, 'assets.json')) ? JSON.parse(read('assets.json').toString()) : []
        const { geometry: assets } = validatePlacements(io.cwd, { sectors: world.sectors, assets: placed })
        const coarse =
          existsSync(join(folder, 'manifest.json')) && JSON.parse(read('manifest.json').toString()).profile === 'coarse'
        const geometry = { paintedLight: sceneStrokes(io.cwd, name), world, shell, assets, ...(anatomy && { anatomy }) }
        const bytes = bakeLight(geometry, coarse ? coarseBakeProfile : undefined)
        const temporary = join(folder, 'light.bin.tmp')
        writeFileSync(temporary, bytes, { flag: 'wx' })
        try {
          renameSync(temporary, join(folder, 'light.bin'))
        } finally {
          rmSync(temporary, { force: true })
        }
      }
      io.say('Baked light for ' + ids.join(', ') + '.')
      return { ok: true, value: ids }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return missing()
      return failure('Check the built geometry and write access before baking light.')
    }
  },
}
