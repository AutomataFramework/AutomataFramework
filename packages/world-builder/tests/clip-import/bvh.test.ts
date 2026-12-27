import { expect, test } from 'bun:test'
import { readBvh, type BvhChannel, type BvhJoint, type BvhMotion } from '../../src/clip-import/bvh.ts'

const first = '-1.25 +2 3e-2 10 20 30 40 50 60'
const second = '0 0 0 -10 -20 -30 -40 -50 -60'

function capture(order = 'ZXY') {
  const rotations = [...order].map((axis) => axis + 'rotation')
  return [
    'HIERARCHY',
    'ROOT Hips',
    '{',
    '  OFFSET 0 -2.5 1E+1',
    '  CHANNELS 6 Zposition Xposition Yposition ' + rotations.join(' '),
    '  JOINT Spine {',
    '    OFFSET 0 .5 0',
    '    CHANNELS 3 ' + rotations.toReversed().join(' '),
    '    End Site { OFFSET 0 2 0 }',
    '  }',
    '}',
    'MOTION',
    'Frames: 2',
    'Frame Time: 1.25e-2',
    first,
    second,
  ].join('\n')
}

function motion(text: string): BvhMotion {
  const result = readBvh('walk.bvh', text)
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  return result.value
}

function problem(text: string, line: number, message: RegExp) {
  const result = readBvh('bad.bvh', text)
  if (result.ok) throw Error('Accepted malformed BVH')
  expect(result.problems).toHaveLength(1)
  expect(result.problems[0]).toMatchObject({ file: 'bad.bvh', line, message: expect.stringMatching(message) })
}

const orders: BvhChannel[][] = [
  ['Xrotation', 'Yrotation', 'Zrotation'],
  ['Xrotation', 'Zrotation', 'Yrotation'],
  ['Yrotation', 'Xrotation', 'Zrotation'],
  ['Yrotation', 'Zrotation', 'Xrotation'],
  ['Zrotation', 'Xrotation', 'Yrotation'],
  ['Zrotation', 'Yrotation', 'Xrotation'],
]

for (const rotations of orders) {
  const order = rotations.map((channel) => channel[0]).join('')
  test('keeps ' + order + ' channels in file order and samples in frame order', () => {
    const { joints, frames, frameSeconds, values } = motion(capture(order))
    const translations: BvhChannel[] = ['Zposition', 'Xposition', 'Yposition']
    const spine: BvhJoint = {
      name: 'Spine',
      parent: 0,
      offset3D: { x: 0, y: 0.5, z: 0 },
      channels: rotations.toReversed(),
    }
    expect(joints).toEqual([
      {
        name: 'Hips',
        parent: -1,
        offset3D: { x: 0, y: -2.5, z: 10 },
        channels: [...translations, ...rotations],
      },
      spine,
      { name: 'End Site', parent: 1, offset3D: { x: 0, y: 2, z: 0 }, channels: [] },
    ])
    expect(frames).toBe(2)
    expect(frameSeconds).toBe(0.0125)
    expect(values).toEqual(
      new Float32Array([-1.25, 2, 0.03, 10, 20, 30, 40, 50, 60, 0, 0, 0, -10, -20, -30, -40, -50, -60]),
    )
  })
}

test('returns to the parent after each branch and accepts tabs, blank lines and CRLF', () => {
  const branch = capture().split('\n').slice(5, 10).join('\n').replace('Spine', 'Arm')
  const text = capture()
    .replace('\n}', '\n\n' + branch + '\n}')
    .replace(first, first + ' 7 8 9')
    .replace(second, second + ' 1 2 3')
  const windows = text.replaceAll(' ', '\t').replaceAll('\n', '\r\n') + '\r\n'
  const parsed = motion(windows)
  expect(parsed.joints.map(({ name, parent }) => [name, parent])).toEqual([
    ['Hips', -1],
    ['Spine', 0],
    ['End Site', 1],
    ['Arm', 0],
    ['End Site', 3],
  ])
  expect(parsed.values.slice(-3)).toEqual(new Float32Array([1, 2, 3]))
  problem(windows.replace('7\t8\t9', '7\t8'), 21, /12.*11/)
})

test('checks the width of each frame even when the total value count matches', () => {
  problem(capture().replace('50 60\n0', '50\n60 0'), 15, /9.*8/)
  problem(capture() + ' 0', 16, /9.*10/)
  problem(capture().replace(first, ''), 15, /9.*0/)
  problem(capture().replace('Frames: 2', 'Frames: 1'), 16, /frame/i)
  problem(capture().replace('Frames: 2', 'Frames: 999999999'), 17, /frame/i)
})

test('reports the source line for malformed hierarchy declarations and missing sections', () => {
  problem('', 1, /HIERARCHY/)
  problem(capture().replace('HIERARCHY', 'SKELETON'), 1, /HIERARCHY/)
  problem(capture().replace('ROOT', 'JOINT'), 2, /ROOT/)
  problem(capture().replace('Hips', ''), 2, /name/i)
  problem(capture().replace('{', '['), 3, /\{/)
  problem(capture().replace('OFFSET', 'ORIGIN'), 4, /OFFSET/)
  problem(capture().replace('1E+1', ''), 4, /number|offset/i)
  problem(capture().replace('CHANNELS 6', 'CHANNELS 7'), 5, /channel/i)
  problem(capture().replace('Zposition', 'Xposition'), 5, /Xposition/)
  problem(capture().replace('JOINT', 'ROOT'), 6, /JOINT/)
  problem(capture().replace('CHANNELS 3 Yrotation', 'CHANNELS 3 Qrotation'), 8, /Qrotation/)
  problem(capture().replace('End Site', 'End Tip'), 9, /Site/)
  problem(capture().replace('0 2 0', '0 nan 0'), 9, /number/i)
  problem(capture().replace('\n}\n', '\n'), 11, /\}/)
  problem(capture().replace('MOTION\n', ''), 12, /MOTION/)
})

test('rejects malformed headers, non-decimal values and float overflow', () => {
  problem(capture().split('Frames')[0]!, 13, /Frames/)
  for (const count of ['0', '-2', '1.5', '2x', 'NaN'])
    problem(capture().replace('Frames: 2', 'Frames: ' + count), 13, /Frames/)
  problem(capture().replace('Frame Time:', 'Frame Rate:'), 14, /Frame Time/)
  for (const time of ['0', '-1', '1e500', '0.1 s']) problem(capture().replace('1.25e-2', time), 14, /time|number/i)
  for (const value of ['3e', '1.5x', '0x10', 'NaN', 'Infinity', '1e40'])
    problem(capture().replace('3e-2', value), 15, /number|float/i)
})

test('successive reads share no hierarchy, frame data or failure state', () => {
  const original = motion(capture())
  original.values[0] = 99
  problem(capture().replace('CHANNELS', 'BAD'), 5, /CHANNELS/)
  const other = motion(
    [
      'HIERARCHY',
      'ROOT Head {',
      'OFFSET 1 0 0',
      'CHANNELS 3 Xrotation Zrotation Yrotation',
      '}',
      'MOTION',
      'Frames:1',
      'Frame Time : .25',
      '1 2 3',
    ].join('\n'),
  )
  expect(other.joints).toHaveLength(1)
  expect(other.values).toEqual(new Float32Array([1, 2, 3]))
  const again = motion(capture())
  expect(again.joints).toEqual(original.joints)
  expect(again.joints[0]).not.toBe(original.joints[0])
  expect(again.values[0]).toBe(-1.25)
})
