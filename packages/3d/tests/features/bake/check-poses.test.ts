import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { expect, test } from 'bun:test'
import { bendLimits, checkPoses, findLayerLeaks } from '../../../src/bake.ts'
import { humanJoints, type HumanBone } from '../../../src/rig/human.ts'
import { reportPicture } from '../../../src/check-poses/limits.ts'
import { selectedPoses } from '../../../src/check-poses/poses.ts'
import { transform } from '../../../src/geometry/matrix.ts'
import { transforms } from '../../../src/check-poses/skin.ts'
import { template } from '../rig/templates.ts'
import { report, sample } from './pose-report.ts'

test('rest and both ends of each local limit follow human joint order on both templates', () => {
  const names = ['rest']
  for (const part of Object.keys(humanJoints) as HumanBone[])
    for (const [axis, [least, most]] of Object.entries(bendLimits[part])) {
      expect(least).toBeLessThan(most)
      names.push(part + '.' + axis + '.least', part + '.' + axis + '.most')
    }
  expect(names).toHaveLength(95)
  for (const base of ['boy', 'girl']) {
    const rig = template(base)
    const joints = rig.joints.toReversed()
    const poses = checkPoses({ joints })
    expect(poses.map(({ name }) => name)).toEqual(names)
    const rest = poses[0]!.rotations
    for (const { name, rotations } of poses.slice(1)) {
      const part = name.split('.')[0] as HumanBone
      const index = joints.findIndex((joint) => joint.name === humanJoints[part])
      expect(rotations).toBeInstanceOf(Float32Array)
      expect(rotations.some((value, i) => value !== rest[i])).toBe(true)
      expect(rotations.every((value, i) => Math.floor(i / 4) === index || value === rest[i])).toBe(true)
    }
  }
})

test('paired limbs mirror each bend and flex in the anatomical direction on both figures', () => {
  for (const base of ['boy', 'girl']) {
    const rig = template(base)
    const poses = new Map(checkPoses(rig).map(({ name, rotations }) => [name, transforms(rig, rotations)!]))
    function motion(name: string) {
      const part = name.split('.')[0] as HumanBone
      const index = rig.joints.findIndex((joint) => joint.name === humanJoints[part])
      return new Float32Array(poses.get(name)!.slice(index * 16, index * 16 + 16))
    }
    // Compare three independent offsets from the pivot. The hands have slightly different rest positions.
    for (const name of poses.keys()) {
      if (!name.startsWith('left')) continue
      for (const axis of ['x', 'y', 'z']) {
        const offset = { x: 0, y: 0, z: 0, [axis]: 0.3 }
        const left = transform(motion(name), offset, 0)
        const right = transform(motion(name.replace('left', 'right')), { ...offset, x: -offset.x }, 0)
        expect(Math.hypot(left.x + right.x, left.y - right.y, left.z - right.z), base + ' ' + name).toBeLessThan(1e-3)
      }
    }
    function shift(name: string, child: string) {
      const point = rig.joints.find((joint) => joint.name === child)!.bind
      const rest = { x: point[12]!, y: point[13]!, z: point[14]! }
      const posed = transform(motion(name), rest)
      return { y: posed.y - rest.y, z: posed.z - rest.z }
    }
    expect(shift('spine.z.least', 'spine_02').z).toBeGreaterThan(0.02)
    expect(shift('chest.z.least', 'spine_04').z).toBeGreaterThan(0.015)
    for (const [side, suffix] of [
      ['left', '_l'],
      ['right', '_r'],
    ] as const) {
      expect(shift(side + 'LowerLeg.z.least', 'foot' + suffix).z).toBeLessThan(-0.1)
      expect(shift(side + 'UpperLeg.z.most', 'calf' + suffix).z).toBeGreaterThan(0.2)
      expect(shift(side + 'LowerArm.z.least', 'hand' + suffix).z).toBeGreaterThan(0)
      expect(shift(side + 'UpperArm.z.least', 'lowerarm' + suffix).z).toBeGreaterThan(0)
      expect(shift(side + 'Foot.z.least', 'ball' + suffix).y).toBeLessThan(-0.04)
      expect(shift(side + 'Foot.z.most', 'ball' + suffix).y).toBeGreaterThan(0.02)
      expect(shift(side + 'Shoulder.y.least', 'upperarm' + suffix).y).toBeGreaterThan(0.04)
      expect(shift(side + 'Shoulder.y.most', 'upperarm' + suffix).y).toBeLessThan(-0.01)
    }
  }
})

test('a custom bone map preserves human poses and bends a tail by thirty degrees about each axis', () => {
  const rig = template('boy')
  const spine = rig.joints[1]!
  const tail = { ...spine, name: 'tail', rotation3D: { x: 0, y: 0, z: 0, w: 1 } }
  const poses = checkPoses({ joints: [tail, { ...spine, name: 'stem' }] }, { spine: 'stem' })
  const original = checkPoses({ joints: [spine] })
  const reassigned = checkPoses({ joints: [spine] }, { leftLowerLeg: spine.name })
  expect(reassigned.map(({ name }) => name)).toEqual(['rest', 'leftLowerLeg.z.least', 'leftLowerLeg.z.most'])
  expect(poses.slice(0, 7).map(({ name, rotations }) => [name, rotations.slice(4)])).toEqual(
    original.map(({ name, rotations }) => [name, rotations.slice()]),
  )
  expect(poses).toHaveLength(13)
  for (const [index, { name, rotations }] of poses.slice(7).entries()) {
    const axis = Math.floor(index / 2)
    expect(name).toBe('tail.' + 'xyz'[axis] + (index % 2 ? '.most' : '.least'))
    expect(rotations[axis]).toBeCloseTo(index % 2 ? 0.258819 : -0.258819, 6)
    expect(rotations[3]).toBeCloseTo(0.965926, 6)
  }
})

test('ten legacy pose filters retain their labels and select the corresponding endpoints', () => {
  const rig = template('boy')
  const aliases = [
    'spine_01',
    'spine_03',
    'spine_04',
    'spine_05',
    'upperarm_l',
    'upperarm_r',
    'lowerarm_l',
    'lowerarm_r',
    'neck_01',
    'thigh_l',
  ]
  const endpoints = [
    'spine.x.most',
    'chest.y.least',
    'chest.z.least',
    'chest.x.least',
    'leftUpperArm.z.least',
    'rightUpperArm.z.least',
    'leftLowerArm.x.most',
    'rightLowerArm.x.most',
    'neck.y.most',
    'leftUpperLeg.x.least',
  ]
  const expected = selectedPoses(rig, endpoints)
  expect(selectedPoses(rig, aliases)).toEqual(expected.map(({ rotations }, i) => ({ rotations, name: aliases[i]! })))
  const { mesh, splats } = sample()
  const options = { width: 32, height: 64, boneMap: { spine: 'hinge' } }
  const leaks = findLayerLeaks(mesh, splats, { ...options, poses: aliases })
  expect([...new Set(leaks.map(({ pose }) => pose))]).toEqual(aliases)
  expect(() => findLayerLeaks(mesh, splats, { poses: ['unknown'] })).toThrow('Unknown check pose')
})

test('Node and Bun produce identical check poses and layer reports', () => {
  const result = report()
  expect(result.leaks.some(({ pose }) => pose === 'spine.x.most')).toBe(true)
  const node = execFileSync('node', [join(import.meta.dirname, 'pose-report.ts')], {
    encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024,
  })
  expect(node.trim() === JSON.stringify(result)).toBe(true)
})

test('automatic pictures halve to the floor and keep every requested pose and view', () => {
  const { mesh, splats } = sample()
  for (const [count, width] of [
    [1, 256],
    [7, 128],
    [95, 64],
  ] as const) {
    const poses = Array<string>(count).fill('rest')
    const manual = findLayerLeaks(mesh, splats, { poses: ['rest'], width, height: 2 * width })
    expect(manual.length).toBeGreaterThan(0)
    expect(findLayerLeaks(mesh, splats, { poses, width: 'auto' })).toEqual(poses.flatMap(() => manual))
  }
})

test('the quarter-bake budget accepts equality and reports an overrun at the minimum size', () => {
  const widths: number[] = []
  const measure = (width: number) => {
    widths.push(width)
    return width
  }
  expect(reportPicture(512, measure)).toEqual({
    width: 128,
    height: 256,
    milliseconds: 128,
    budget: 128,
    withinBudget: true,
  })
  expect(widths).toEqual([256, 128])
  widths.length = 0
  expect(reportPicture(200, measure)).toEqual({
    width: 64,
    height: 128,
    milliseconds: 64,
    budget: 50,
    withinBudget: false,
  })
  expect(widths).toEqual([256, 128, 64])
})
