import { expect, test } from 'bun:test'
import { z } from 'zod'
import { byType, changeEach, changeFields, envelope, recordId, uniqueIds, withIds } from '../../../src/index.ts'

test('withIds names each record by its place, keeps the ids that are there and passes over a taken name', () => {
  const lines = [{ words: 'a' }, { id: 'line-3', words: 'b' }, { words: 'c' }]
  const named = [
    { id: 'line-1', words: 'a' },
    { id: 'line-3', words: 'b' },
    { id: 'line-3-2', words: 'c' },
  ]
  expect(withIds('line')(lines)).toEqual(named)
  expect(withIds('line')(named)).toEqual(named)
  expect(lines[0]).toEqual({ words: 'a' })
  expect(withIds(byType)([{ type: 'text' }, { type: 'bar' }])).toEqual([
    { id: 'text-1', type: 'text' },
    { id: 'bar-2', type: 'bar' },
  ])
})

test('a step changes the named fields only, and leaves a value of another shape for the schema to refuse', () => {
  const change = changeFields({ cards: changeEach(changeFields({ lines: withIds('line') })) })
  expect(change({ id: 'dock', cards: [{ lines: [{}] }, { lines: 'none' }, 4] })).toEqual({
    id: 'dock',
    cards: [{ lines: [{ id: 'line-1' }] }, { lines: 'none' }, 4],
  })
  expect(change({ id: 'dock' })).toEqual({ id: 'dock' })
  expect(change('dock')).toBe('dock')
  expect(changeEach(withIds('row'))({ west: [{}], east: [{}] })).toEqual({
    west: [{ id: 'row-1' }],
    east: [{ id: 'row-1' }],
  })
})

test('the shared lines of a file take a uid, and a list refuses a record with no id or with one twice', () => {
  const file = z.strictObject({
    ...envelope('door', 2, z.string()),
    parts: z.array(z.strictObject({ id: recordId })).superRefine(uniqueIds),
  })
  const good = { format: 2, id: 'gate', uid: 'uid://f0ap4nrapkvoa', kind: 'door', parts: [{ id: 'hinge' }] }
  expect(file.safeParse(good).success).toBe(true)
  expect(file.safeParse({ ...good, uid: undefined }).success).toBe(true)
  for (const uid of ['f0ap4nrapkvoa', 'uid://f0ap4nrapkvo', 'uid://z0ap4nrapkvoa', 'uid://F0AP4NRAPKVOA'])
    expect(file.safeParse({ ...good, uid }).error?.issues).toMatchObject([{ path: ['uid'] }])
  expect(file.safeParse({ ...good, parts: [{}] }).error?.issues).toMatchObject([{ path: ['parts', 0, 'id'] }])
  expect(file.safeParse({ ...good, parts: [{ id: 'hinge' }, { id: 'hinge' }] }).error?.issues).toMatchObject([
    { path: ['parts', 1, 'id'], message: 'The id "hinge" is in this list twice.' },
  ])
})
