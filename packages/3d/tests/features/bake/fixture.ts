import { bendy, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { bakeModel, type BakeOptions } from '../../../src/bake.ts'
export const options: BakeOptions = {
  seed: 1,
  count: 2000,
  density: { face: 4, hands: 3 },
  names: { names: 'humanoid' },
}
export const bytes = glb(bendy())
export const bake = (settings = options, input: Uint8Array = bytes) =>
  Buffer.from(checked(bakeModel('models/hero.glb', input, settings)))
export const json = (output: Buffer) => output.toString('utf8', 20, 20 + output.readUInt32LE(12))
