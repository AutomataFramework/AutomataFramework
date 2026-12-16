// Which picture says Use or Next on each device (step 10a); and `"touch": false` keeps `use` and `next` off the
// standing touch buttons.
import { expect, test } from 'bun:test'
import { faceOf } from '../../../src/features/hint-look/face.ts'
import { touchActions } from '../../../src/features/touch-places/places.ts'

const row = (key: string, padInput: string, pad = 'X') => ({
  id: 'use',
  label: 'use',
  kind: 'button' as const,
  key,
  keys: [key],
  pad,
  padInput,
  mouse: '',
  canTap: false,
})

test("with keys a control shows its key's cap; with a pad its picture, or its words where it has none", () => {
  expect(faceOf(row('E', 'button:2'), false)).toEqual({ cap: 'E' })
  expect(faceOf(row('E', 'button:2'), true)).toMatchObject({ word: 'padX' })
  expect('picture' in faceOf(row('E', 'button:2'), true)).toBe(true)
  expect(faceOf(row('E', 'button:16', 'Pad 17'), true)).toEqual({
    word: 'Pad 17',
  })
  // After a remap the row holds the new key, so the bar shows it.
  expect(faceOf(row('F', 'button:2'), false)).toEqual({ cap: 'F' })
})

const action = (id: string, kind: 'button' | 'stick', touch?: boolean) => ({
  id,
  label: id,
  kind,
  keys: [],
  pad: [],
  ...(touch === undefined ? {} : { touch }),
})

test('`use` and `next` with "touch": false get no standing touch button', () => {
  const ids = touchActions([
    action('move', 'stick'),
    action('jump', 'button'),
    action('use', 'button', false),
    action('next', 'button', false),
    action('run', 'button', true),
  ]).map((one) => one.id)
  expect(ids).toEqual(['move', 'jump', 'run'])
})
