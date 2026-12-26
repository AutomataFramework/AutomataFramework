import { expect, test } from 'bun:test'
import { readSkin, readSplats, poseFigure, clipLayer, remapJoints, type Skin } from '../../../src/scene.ts'
import { samples } from '../../../src/bake/sample.ts'
import { checked } from '../../lib/figure-fixture.ts'
import { figure, root, wave } from '../../fixtures/pose-numbers/pose.ts'
import { bake, bytes, options } from './fixture.ts'

test('BAKE-16 every baked centre follows its mesh triangle through Wave', () => {
  const settings = { ...options, count: 20000 }
  const { model, rig, clips } = figure(bytes)
  const skin = checked(readSkin(model, 'bendy.glb'))
  const baked = checked(readSplats('bendy.splat.glb', bake(settings)))
  const points = baked.splats[0]!
  const weights = checked(readSkin(baked, 'bendy.splat.glb')).primitives[0]!
  const order = checked(remapJoints(rig, baked, 'bendy.splat.glb'))
  const meshOrder = checked(remapJoints(rig, model, 'bendy.glb'))
  const matrices: number[] = []
  function component(
    positions: number[],
    primitive: Skin['primitives'][number],
    mapping: number[],
    index: number,
    axis: number,
  ) {
    let sum = 0
    for (let slot = index * 4; slot < index * 4 + 4; slot++) {
      const start = mapping[primitive.joints[slot]!]! * 16 + axis
      let value = matrices[start + 12]!
      for (let column = 0; column < 3; column++) value += positions[index * 3 + column]! * matrices[start + column * 4]!
      sum += primitive.weights[slot]! * value
    }
    return sum
  }
  for (const ticks of [0, 15, 30, 45]) {
    poseFigure(rig, [clipLayer(clips, [{ ...wave, ticks }])], root, matrices)
    let index = 0,
      maximum = 0
    for (const { corners, shares, part } of samples(model, skin, settings)) {
      let squared = 0
      for (let axis = 0; axis < 3; axis++) {
        const expected = corners.reduce(
          (sum, corner, i) =>
            sum +
            shares[i]! * component(model.meshes[part]!.positions, skin.primitives[part]!, meshOrder, corner, axis),
          0,
        )
        squared += (component(points.positions, weights, order, index, axis) - expected) ** 2
      }
      maximum = Math.max(maximum, Math.sqrt(squared))
      index++
    }
    expect(index).toBe(points.count)
    expect(maximum).toBeLessThanOrEqual(1 / 65536)
  }
})
