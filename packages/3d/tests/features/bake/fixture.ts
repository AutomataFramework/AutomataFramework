import { bendy, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { bakeModel3D, type BakeOptions3D } from '../../../src/bake.ts'
export const options: BakeOptions3D = {
  seed: 1,
  count: 2000,
  density: { face: 4, hands: 3 },
  names: { names: 'humanoid' },
}
export const bytes = glb(bendy())
export const bake = (settings = options, input = bytes) =>
  Buffer.from(checked(bakeModel3D('models/hero.glb', input, settings)))
export const json = (output: Buffer) => output.toString('utf8', 20, 20 + output.readUInt32LE(12))
