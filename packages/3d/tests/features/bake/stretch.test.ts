import { expect, test } from 'bun:test'
import { samples } from '../../../src/bake/sample.ts'
import { garmentStretch } from '../../../src/bake/stretch/stretch.ts'
import { readGlb } from '../../../src/models/model.ts'
import { readSkin } from '../../../src/models/skins.ts'
import { bendyFull, checked } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { options } from './fixture.ts'

function sleeve(flex: boolean) {
  const model = checked(readGlb('sleeve', glb(bendyFull())))
  const skin = checked(readSkin(model, 'sleeve'))
  const upper = skin.joints.findIndex(({ name }) => name === 'upperarm_l')
  const lower = skin.joints.findIndex(({ name }) => name === 'lowerarm_l')
  const elbow = skin.joints[lower]!.inverseBind
  const x = -elbow[12]! / 2,
    y = -elbow[13]! / 2
  const mesh = model.meshes[0]!
  Object.assign(model.source, { extras: { automataRegions: 1 } })
  Object.assign(mesh, {
    indices: [0, 1, 2, 3, 4, 5],
    regions: new Uint8Array(6).fill(17),
    positions: [
      x + 0.01,
      y + 0.08,
      0,
      x - 0.01,
      y + 0.08,
      0,
      x + 0.01,
      y + 0.08,
      0.05,
      x - 0.39,
      y + 0.08,
      0,
      x - 0.41,
      y + 0.08,
      0,
      x - 0.39,
      y + 0.08,
      0.05,
    ],
    normals: [],
  })
  skin.primitives[0] = {
    joints: [flex ? upper : lower, lower, flex ? upper : lower, lower, lower, lower].flatMap((i) => [i, 0, 0, 0]),
    weights: Array.from({ length: 6 }, () => [1, 0, 0, 0]).flat(),
  }
  const points = [...samples(model, skin, options)]
  expect(points).toHaveLength(options.count)
  return {
    elbow: points.filter((p) => p.triangle === 0).length,
    cuff: points.filter((p) => p.triangle === 1).length,
    growth: garmentStretch(model, skin).get(0),
  }
}

test('a bending sleeve spends more of its sample budget on the elbow than the cuff', () => {
  const { elbow, cuff, growth } = sleeve(true)
  expect(growth![0]).toBe(2.5)
  expect(growth![1]).toBeCloseTo(1)
  expect(elbow / cuff).toBeCloseTo(2.5, 2)
})

test('equal areas on a single joint get an even share of the sample budget', () => {
  const { elbow, cuff } = sleeve(false)
  expect(elbow).toBe(cuff)
})
