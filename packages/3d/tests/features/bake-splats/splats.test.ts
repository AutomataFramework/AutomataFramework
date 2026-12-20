import { expect, test } from 'bun:test'
import { readGlb3D, readSkin3D, readSplats3D } from '../../../src/scene.ts'
import { influence } from '../../../src/features/bake-splats/splats.ts'
import { samples } from '../../../src/features/bake-sample/sample.ts'
import { bendy, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { bake, options } from '../bake/fixture.ts'
test('BAKE-7 read every texel through repeat, clamp and mirror with and without a factor', () => {
  for (const mode of [10497, 33071, 33648])
    for (const factor of [1, 0.5]) {
      const input = bendy()
      Object.assign(input.source, { samplers: [{ wrapS: mode, wrapT: mode }] })
      Object.assign(input.source.textures[0]!, { sampler: 0 })
      if (factor !== 1)
        Object.assign(input.source.materials[0]!.pbrMetallicRoughness, { baseColorFactor: [factor, factor, factor, 0] })
      const view = input.source.bufferViews[1]!
      for (let i = view.byteOffset; i < view.byteOffset + view.byteLength; i += 8) {
        input.binary.writeFloatLE(input.binary.readFloatLE(i) + 1, i)
        input.binary.writeFloatLE(input.binary.readFloatLE(i + 4) - 1, i + 4)
      }
      const bytes = glb(input)
      const model = checked(readGlb3D('hero', bytes))
      const uv = model.meshes[0]!.coordinates
      const points = checked(readSplats3D('points', bake(options, bytes))).splats[0]!
      let index = 0
      for (const { corners } of samples(model, checked(readSkin3D(model, 'hero')), options)) {
        const column = (uv[corners[0]! * 2]! - 1) * 4 - 0.5,
          row = (uv[corners[0]! * 2 + 1]! + 1) * 4 - 0.5
        const x = mode === 33071 ? 3 : mode === 33648 ? 3 - column : column
        const y = mode === 33071 ? 0 : mode === 33648 ? 3 - row : row
        expect(points.colours.slice(index * 3, index * 3 + 3).map((value) => Math.round(value * 255))).toEqual(
          [64 + 56 * x, 64 + 56 * y, 224 - 32 * y].map((value) => value * factor),
        )
        expect(points.opacity[index++]).toBe(1)
      }
    }
})
test('BAKE-8 keep four joints, break ties by index and renormalize', () => {
  const result = influence(
    { joints: [4, 3, 0, 0, 2, 1, 0, 0, 0, 0, 0, 0], weights: [0.5, 0.5, 0, 0, 0.5, 0.5, 0, 0, 1, 0, 0, 0] },
    [0, 1, 2],
    [0.4, 0.5, 0.1],
  )
  expect(result.map((item) => item.joint)).toEqual([1, 2, 3, 4])
  const weights = [5 / 18, 5 / 18, 4 / 18, 4 / 18]
  for (const [index, expected] of weights.entries()) expect(result[index]!.weight).toBeCloseTo(expected, 15)
  expect(result.map(({ weight }) => Math.fround(weight))).toEqual(weights.map(Math.fround))
  expect(result.reduce((sum, item) => sum + item.weight, 0)).toBeCloseTo(1, 12)
})
