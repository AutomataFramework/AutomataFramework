import { expect, test } from 'bun:test'
import type { Heard } from '@automataframework/core'
import { heardSounds } from '../../../src/features/heard-sounds/heard.ts'

function check(item: Heard, angle: number, side: string) {
  let spoken = ''
  const { cues } = heardSounds()(
    [item],
    { x: 0, y: 0, project: () => ({ x: 0, y: -1 }) },
    0,
    (key, values) => String(values?.side ?? key),
    (words) => {
      spoken = words
    },
  )
  expect(cues[0]?.angle).toBe(angle)
  expect(spoken).toBe(side)
}

test('CAM-49 a bearing overrides projection and preserves the old fallback without one', () => {
  const base = { id: 'bell', mark: 'bell', pan: 0, gain: 1, near: false, seconds: 1 }
  const sound = { ...base, position3D: { x: 0, y: 0, z: 1 } }
  for (const [bearing, side] of [
    [0, 'sideRight'],
    [Math.PI / 2, 'sideBehind'],
    [Math.PI, 'sideLeft'],
    [-Math.PI / 2, 'sideAhead'],
  ] as const)
    check({ ...sound, bearing, facing: 0 }, bearing, side)
  check(sound, -Math.PI / 2, 'sideUp')
  check({ ...base, position2D: { x: 1, y: 0 }, facing: Math.PI / 2 }, -Math.PI / 2, 'sideAhead')
})
