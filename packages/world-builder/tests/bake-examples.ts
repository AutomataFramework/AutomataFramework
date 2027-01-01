import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sourceHook } from '../../../scripts/source-3d.ts'
import { galleryProfile } from '../../../scripts/environment-examples.ts'

const hook = await sourceHook()
const { environmentLight } = await import('../src/commands/light.ts')
const { keepBake } = await import('../src/light-bake/seam/baker.ts')
const { readMaterials } = await import('../src/plan-check/files.ts')
hook?.deregister()

export async function retain(cwd: string, id: string) {
  if (id !== 'gallery') {
    const result = await environmentLight.run({ id, keep: true }, { cwd, say() {} })
    if (!result.ok) throw Error(id + ' ' + result.problems[0]!.message)
    return
  }
  // The gallery preview has a custom lamp and sun that are not CLI defaults.
  const folder = join(cwd, 'public/built', id)
  const read = (name: string) => readFileSync(join(folder, name))
  const input = {
    world: JSON.parse(read('world.json').toString()),
    shell: read('shell.glb'),
    anatomy: read('anatomy.glb'),
    materials: readMaterials(join(cwd, 'public')),
  }
  writeFileSync(join(folder, 'light.bin'), await keepBake(input, galleryProfile, join(folder, 'bake')))
}

if (import.meta.main) {
  for (const path of process.argv.slice(3)) {
    const [name, , id] = path.split('/')
    // oxlint-disable-next-line no-await-in-loop -- match the sequential CLI bake.
    await retain(join(process.argv[2]!, name!), id!)
  }
}
