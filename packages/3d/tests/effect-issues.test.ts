import { expect, test } from 'bun:test'
import { readContent } from '@automataframework/core'
import { effectKinds } from '../src/effects/schema.ts'

test('effect errors name the entry, field and exact requirement for each failed rule', () => {
  const result = readContent(effectKinds.effects3D, {
    kind: 'effects3D',
    format: 1,
    id: 'Bad',
    materials: { Bad: {}, tile: { color: 'red', glow: -1, shine: 2 } },
    lightings: { dawn: { mode: 'bright' } },
    lamps: { lamp: { kind: 'beam', strength: 0, radius: 'far', cone: 90, extra: 1, other: 2 } },
    screens: { crt: { scanlineRows: 1.5 } },
    levels: { yard: { grade: 1 } },
  })
  if (result.ok) throw Error('Expected invalid effects')
  expect(result.problems.map(({ message }) => message)).toEqual([
    'Effects file "id" must start with a lowercase letter and use only lowercase letters, digits and hyphens.',
    'Bad "materials" must start with a lowercase letter and use only lowercase letters, digits and hyphens.',
    'tile "color" must be a color like #ffb060.',
    'tile "glow" must be at least 0.',
    'tile "shine" must be at most 1.',
    'dawn "mode" must be retro or modern.',
    'lamp "kind" must be point or spot.',
    'lamp "strength" must be greater than 0.',
    'lamp "radius" must be a finite number.',
    'lamp "cone" must be at most 89.',
    'lamp "extra" is unknown and should be removed.',
    'lamp "other" is unknown and should be removed.',
    'crt "scanlineRows" must be a whole number.',
    'yard "grade" must be of type string.',
  ])
})
