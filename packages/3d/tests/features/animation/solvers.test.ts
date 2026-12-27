import { expect, test } from 'bun:test'
import { angleOf, clamp, cosine, distance3D, sine, type Vector3D } from '@automataframework/core'
import { compose } from '../../../src/geometry/matrix.ts'
import { vector } from '../../../src/pose/pose-intent.ts'
import { at, chain, fixture } from './fixture.ts'

const position = (matrices: number[], joint: number) => vector(matrices, joint * 16 + 12)
const reach = { id: 'reach', root: 'bone0', tip: 'bone5' } as const

test('lookAt and aim follow a moving subject up to the turn limit', async () => {
  using scene = await fixture()
  const target = { subject: 'goal' }
  for (const type of ['lookAt', 'aim'] as const) {
    const forward = type === 'lookAt'
    const turn = {
      id: 'follow',
      type,
      joint: 'bone0',
      target,
      maxDegrees: 30,
      ...(type === 'aim' && { axis3D: at(1) }),
    }
    for (let degrees = -50; degrees <= 50; degrees += 5) {
      const angle = (degrees * Math.PI) / 180
      scene.move(forward ? at(sine(angle), 0, cosine(angle)) : at(cosine(angle), 0, -sine(angle)))
      const matrix = scene.pose([turn])
      expect((angleOf(matrix[8]!, matrix[10]!) * 180) / Math.PI).toBeCloseTo(clamp(degrees, -30, 30), 4)
    }
  }
})

test('later constraints see the earlier turn and blend only selected channels in model space', async () => {
  using scene = await fixture()
  const joints = chain()
  joints[1]!.scale3D = at(2, 2, 2)
  joints[1]!.rotation3D = { x: 0, y: sine(Math.PI / 4), z: 0, w: cosine(Math.PI / 4) }
  joints[3]!.parent = 0
  joints[3]!.position3D = at(5, 0, 2)
  joints[3]!.scale3D = at(4, 6, 8)
  const copy = {
    id: 'copy',
    type: 'boneConstraint',
    joint: 'bone2',
    source: 'bone3',
    copy: ['position', 'rotation', 'scale'],
  } as const
  const root = compose(at(4, 3, 2))
  const full = scene.pose([copy], joints, root)
  for (let i = 0; i < 16; i++) expect(full[32 + i]).toBeCloseTo(full[48 + i]!, 5)
  const half = scene.pose([{ ...copy, weight: 'fade' }], joints)
  expect(position(half, 2)).toEqual(at(3))
  expect(half[32]).toBeCloseTo(3 * cosine(Math.PI / 4))
  expect(half[37]).toBeCloseTo(4)
  expect(half[42]).toBeCloseTo(5 * cosine(Math.PI / 4))
  const aim = { id: 'turn', type: 'lookAt', joint: 'bone3', target: { position3D: at(6, 0, 2) } } as const
  const rotation = { ...copy, copy: ['rotation'] as const }
  const after = scene.pose([aim, rotation], joints)
  expect(after[40]).toBeCloseTo(2)
  expect(after[40]).not.toBeCloseTo(scene.pose([rotation, aim], joints)[40]!)
  expect(position(after, 2).z).toBeCloseTo(-2)
})

function checkLengths(matrices: number[]) {
  for (let joint = 1; joint < 6; joint++)
    expect(distance3D(position(matrices, joint - 1), position(matrices, joint))).toBeCloseTo(1, 5)
}

test('six joints reach within a millimetre and straighten beyond reach', async () => {
  using scene = await fixture()
  function solve(position3D: Vector3D, iterations?: number) {
    return scene.pose([{ ...reach, type: 'fabrikIK', target: { position3D }, iterations }])
  }
  for (const target of [at(2, 2, 1), at(4.998), at(3), at(0), at(0, 4.999)]) {
    const result = solve(target)
    expect(result).toEqual(solve(target, 8))
    expect(position(result, 0)).toEqual(at(0))
    expect(distance3D(position(result, 5), target)).toBeLessThan(0.001)
    checkLengths(result)
  }
  const far = solve(at(0, 6, 8))
  for (let joint = 0; joint < 6; joint++)
    expect(distance3D(position(far, joint), at(0, 0.6 * joint, 0.8 * joint))).toBeLessThan(0.00001)
})

test('splineIK walks unequal path segments without shortening bones around corners', async () => {
  using scene = await fixture([at(1), at(1.25), at(2.6), at(2.6, 5)], 'straight')
  const result = scene.pose([{ ...reach, type: 'splineIK', path: 'tail' }])
  checkLengths(result)
  expect(position(result, 0)).toEqual(at(1))
  expect(position(result, 1)).toEqual(at(2))
  for (let joint = 2; joint < 6; joint++)
    expect(distance3D(position(result, joint), at(2.6, joint - 2 + 0.8))).toBeLessThan(0.00001)
})
