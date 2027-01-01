import { sceneProbes } from '../light/probes/trace.ts'
import { sceneStrokes } from '../light/paint/scene.ts'
import { validatePlacements } from '../asset-place/place.ts'
import { failure } from './failure.ts'
import { existsSync, lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Result } from '@automataframework/core'
import { z } from 'zod'
import { builtReader, coarseBakeProfile, outputWriter } from '../environment/build.ts'
import { bakeLight, keepBake } from '../light-bake/seam/baker.ts'
import { readMaterials } from '../plan-check/files.ts'

type Io = { cwd: string; say(line: string): void }
const missing = () => failure('Build the sector geometry before baking light.')
const planId = z.string().regex(/^[a-z][a-z0-9-]*$/)
const input = z.object({
  keep: z.boolean().optional().describe('Keep bake files in the bake folder under the built plan.'),
  id: planId.optional().describe('The built sector plan to light.'),
})
export const environmentLight = {
  name: 'environment light',
  tool: 'environment_light',
  summary: 'Bake light again from built sector geometry.',
  input,
  async run({ id, keep }: z.infer<typeof input>, io: Io): Promise<Result<string[]>> {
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
        const read = builtReader(folder)
        const world = JSON.parse(read('world.json').toString())
        if (world.id !== name || !/^[a-f0-9]{64}$/.test(world.revision)) return missing()
        const shell = read('shell.glb')
        const anatomy = existsSync(join(folder, 'anatomy.glb')) ? read('anatomy.glb') : undefined
        const placed = existsSync(join(folder, 'assets.json')) ? JSON.parse(read('assets.json').toString()) : []
        const { geometry: assets } = validatePlacements(io.cwd, { sectors: world.sectors, assets: placed })
        const coarse =
          existsSync(join(folder, 'manifest.json')) && JSON.parse(read('manifest.json').toString()).profile === 'coarse'
        const reflectionProbes = sceneProbes(io.cwd, name)
        const materials = reflectionProbes.length || world.bake?.tintedShadows ? readMaterials(root) : {}
        const paintedLight = sceneStrokes(io.cwd, name)
        const geometry = {
          materials,
          reflectionProbes,
          paintedLight,
          world,
          shell,
          assets,
          ...(anatomy && { anatomy }),
        }
        const profile = coarse ? coarseBakeProfile : undefined
        // oxlint-disable-next-line no-await-in-loop -- release each plan's atlases before tracing the next.
        const bytes = keep ? await keepBake(geometry, profile, join(folder, 'bake')) : bakeLight(geometry, profile)
        outputWriter(io.cwd, name)('light.bin', bytes)
      }
      io.say('Baked light for ' + ids.join(', ') + '.')
      return { ok: true, value: ids }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return missing()
      return failure('Check the built geometry and write access before baking light.')
    }
  },
}
