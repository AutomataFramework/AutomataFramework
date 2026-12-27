import { readFileSync } from 'node:fs'
import { bakeDigest } from '@automataframework/3d/bake'
import { args, bakeWalk, output } from './walk.ts'

export const fixture = new URL('../../../../tests/characterization/walk.glb', import.meta.url)
export const body = (id: string = args.template) =>
  readFileSync(new URL('../../../base-figures/models/' + id + '.glb', import.meta.url))

if (import.meta.main) {
  const bytes = await (await bakeWalk(body())).read(output)
  if (!readFileSync(fixture).equals(bytes)) throw Error('The imported walk differs from the recorded GLB.')
  console.log(bakeDigest(bytes))
}
