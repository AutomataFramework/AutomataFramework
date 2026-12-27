import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { readSplats } from '../../../src/models/splats.ts'
import { splatSolidOpacity } from '../../../src/shaders/splat/constants.ts'

test('opacity histogram of the repository splat figures', () => {
  const folder = 'packages/base-figures/models/'
  const histogram: Record<string, { solid: number; translucent: number }> = {}
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.splat.glb'))) {
    const model = readSplats(file, readFileSync(folder + file))
    if (!model.ok) throw Error(model.problems[0]!.message)
    const values = model.value.splats.flatMap((part) => part.opacity)
    const solid = values.filter((value) => value >= splatSolidOpacity).length
    histogram[file] = { solid, translucent: values.length - solid }
  }
  expect(histogram).toEqual({
    'automata-boy.splat.glb': { solid: 20000, translucent: 0 },
    'automata-girl.splat.glb': { solid: 20000, translucent: 0 },
  })
})
