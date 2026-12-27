import { expect, test } from 'bun:test'
import { compose } from '@automataframework/3d/scene'
import { readBvh } from '../../src/clip-import/bvh.ts'
import { fitClip } from '../../src/clip-import/fit.ts'
import { checked, credit } from './walk.ts'

const position3D = { x: 0, y: 1, z: 0 }
const joint = {
  name: 'hips',
  parent: -1,
  position3D,
  rotation3D: { x: 0, y: 0, z: 0, w: 1 },
  scale3D: { x: 1, y: 1, z: 1 },
  bind: compose(position3D),
  inverseBind: compose({ x: 0, y: -1, z: 0 }),
}
const template = { rig: { joints: [joint] }, map: { hips: 'hips' } }

function turns(order: string, rows: string[]) {
  const motion = checked(
    readBvh(
      'turn.bvh',
      `HIERARCHY
ROOT Hips {
 OFFSET 0 1 0
 CHANNELS 3 ${order}
}
MOTION
Frames: ${rows.length}
Frame Time: 0.02
${rows.join('\n')}`,
    ),
  )
  return fitClip(motion, template, {
    id: 'turn',
    frames: [1, rows.length],
    loop: false,
    root: 'travel',
    credit,
    sourceMap: { hips: 'Hips' },
  }).tracks[0]!.values
}
test('the declared BVH order controls the noncommuting turns', () => {
  const xy = turns('Xrotation Yrotation Zrotation', ['90 90 0'])
  const yx = turns('Yrotation Xrotation Zrotation', ['90 90 0'])
  expect(xy[2]).toBeCloseTo(0.5, 4)
  expect(yx[2]).toBeCloseTo(-0.5, 4)
})

test('keys follow one hemisphere across a half turn', () => {
  const values = turns('Yrotation Xrotation Zrotation', ['170 0 0', '190 0 0'])
  expect(values[1]).toBeGreaterThan(0.99)
  expect(values[5]).toBeGreaterThan(0.99)
  expect(values[3]).toBeGreaterThan(0)
  expect(values[7]).toBeLessThan(0)
})
