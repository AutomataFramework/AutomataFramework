// Step 10a, criteria 12 and 13: a HUD item may be a count of pictures, and a text item may show time or a number.
import { expect, test } from 'bun:test'
import { hudSchema } from '../../../src/features/formats/formats.ts'

const hud = (...items: unknown[]) => hudSchema.safeParse({ format: 1, id: 'hud', kind: 'hud', items })
const at = { shows: 'game.hearts', label: 'hearts', where: 'top-left' } as const

test('a count names its icon, and may say how many in all by a number or a path into the state', () => {
  for (const icon of ['heart', 'star', 'circle', 'flag']) expect(hud({ ...at, type: 'count', icon }).success).toBe(true)
  expect(hud({ ...at, type: 'count', icon: 'heart', of: 3 }).data?.items[0]).toEqual({
    ...at,
    type: 'count',
    icon: 'heart',
    of: 3,
  })
  expect(hud({ ...at, type: 'count', icon: 'star', of: 'game.most' }).success).toBe(true)
})

test('a count with no icon, an icon not drawn, or an `of` under 1 or not whole is refused', () => {
  expect(hud({ ...at, type: 'count' }).success).toBe(false)
  expect(hud({ ...at, type: 'count', icon: 'skull' }).success).toBe(false)
  for (const of of [0, -1, 2.5, '']) expect(hud({ ...at, type: 'count', icon: 'heart', of }).success).toBe(false)
})

test('a text item may show its value as time or as a number; one without `as` reads as it did', () => {
  expect(hud({ ...at, type: 'text', as: 'time' }).success).toBe(true)
  expect(hud({ ...at, type: 'text', as: 'number' }).success).toBe(true)
  expect(hud({ ...at, type: 'text', as: 'money' }).success).toBe(false)
  expect(hud({ ...at, type: 'text' }).data?.items[0]).toEqual({ ...at, type: 'text' })
  for (const type of ['icon', 'bar']) expect(hud({ ...at, type }).success).toBe(true)
})

test('G18: only words accept paths and choices, and any text accepts a picture', () => {
  const fields = { gaps: { count: 'game.count' }, choices: ['bring'] }
  for (const type of ['text', 'icon', 'count', 'bar']) {
    const item = type === 'count' ? { ...at, type, icon: 'heart' } : { ...at, type }
    if (type === 'bar' || type === 'icon') expect(hud({ ...item, icon: 'flag' }).success).toBe(false)
    for (const key of ['gaps', 'choices'] as const) expect(hud({ ...item, [key]: fields[key] }).success).toBe(false)
  }
  for (const icon of ['heart', 'star', 'circle', 'flag']) {
    const item = { ...at, type: 'text', icon }
    expect(hud(item).success).toBe(true)
    expect(hud({ ...item, as: 'words', ...fields }).success).toBe(true)
  }
})
