import { registerHooks } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const core = new URL('../../../../core/src/index.ts', import.meta.url).href
registerHooks({
  resolve(name, context, next) {
    return next(name === '@automataframework/core' ? core : name, context)
  },
})
const { bake, bytes, options } = await import('../bake/fixture.ts')
const { glb } = await import('../../lib/glb.ts')
const folder = process.argv[2]!
writeFileSync(join(folder, 'bendy.glb'), bytes)
writeFileSync(join(folder, 'bendy.splat.glb'), bake({ ...options, count: 20000 }))
writeFileSync(join(folder, 'crate.glb'), glb())
for (const surface of ['mesh', 'splat'])
  writeFileSync(
    join(folder, surface + '.json'),
    JSON.stringify({ format: 1, id: 'hero', kind: 'figure3D', model: 'body', surface }),
  )
