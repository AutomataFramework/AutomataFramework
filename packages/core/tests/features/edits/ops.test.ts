import { expect, test } from 'bun:test'
import {
  type AtomicOp,
  type Conflict,
  type ContentFiles,
  type Json,
  applyOp,
  contentKey,
  diffFiles,
  invertOp,
} from '../../../src/index.ts'

const file = 'content/yard.json'
const yard = (value: Json): ContentFiles => new Map([[file, value]])
const item = (id: string, x = 0) => ({ id, x })
const list = yard({ things: [item('a'), item('b'), item('c')] })
const things = { op: 'move', file, path: ['things'], id: 'a', from: null, to: 'c' } as const
function done(files: ContentFiles, op: AtomicOp) {
  const applied = applyOp(files, op)
  if (!applied.ok) throw new Error(JSON.stringify(applied.conflicts))
  return applied
}
const ids = (files: ContentFiles) =>
  (files.get(file) as { things: { id: string }[] }).things.map(({ id }) => id).join('')
const refusal = (files: ContentFiles, op: AtomicOp) => {
  const applied = applyOp(files, op)
  return applied.ok ? undefined : applied.conflicts[0]
}

test.each(['../secret.json', 'content/./a.json', 'content//a.json', '/a.json', 'content\\a.json', 'public/a.json', ''])(
  'the key %j is refused, and so is every op that names it',
  (key) => {
    const { ok, problems } = contentKey(key) as { ok: false; problems: unknown[] }
    expect(ok).toBe(false)
    expect(problems).toHaveLength(1)
    const ops: AtomicOp[] = [
      { op: 'createFile', file: key, value: {} },
      { op: 'set', file: key, path: ['x'], to: 1 },
      { op: 'renameFile', file, to: key },
    ]
    for (const op of ops) expect(refusal(list, op)).toMatchObject({ reason: 'invalid-result', problems })
  },
)

test('a key names a file from the content root', () => {
  for (const key of ['automata.json', 'messages/shop/en.json', 'content/..a.json', 'public.json'])
    expect(contentKey(key)).toEqual({ ok: true, value: key })
})

test('two names that differ only in capitals or in how an accent is stored are one file', () => {
  expect(refusal(list, { op: 'createFile', file: 'content/YARD.json', value: {} })).toMatchObject({
    reason: 'file-exists',
    expected: 'content/YARD.json',
    found: file,
  })
  expect(refusal(list, { op: 'renameFile', file, to: 'Content/yard.json' })?.reason).toBe('file-exists')
  const accent = new Map([['content/caf\u00e9.json', {}]])
  expect(refusal(accent, { op: 'createFile', file: 'content/cafe\u0301.json', value: {} })?.reason).toBe('file-exists')
})

const refusals: [string, AtomicOp, Conflict['reason']][] = [
  ['a file that is not there', { op: 'deleteFile', file: 'content/no.json', value: 1 }, 'missing-file'],
  ['a file that was changed', { op: 'deleteFile', file, value: 1 }, 'stale-value'],
  ['a value that was changed', { op: 'set', file, path: ['things', { id: 'a' }, 'x'], from: 9, to: 1 }, 'stale-value'],
  ['a key that is there already', { op: 'set', file, path: ['things'], to: [] }, 'stale-value'],
  ['a key of an item that is gone', { op: 'set', file, path: ['things', { id: 'z' }, 'x'], to: 1 }, 'missing-target'],
  ['a key that every object has', { op: 'set', file, path: ['constructor', 'name'], to: 1 }, 'missing-target'],
  [
    'an item that would lose its id',
    { op: 'set', file, path: ['things', { id: 'a' }, 'id'], from: 'a' },
    'invalid-result',
  ],
  [
    'the id of another item',
    { op: 'set', file, path: ['things', { id: 'a' }, 'id'], from: 'a', to: 'b' },
    'duplicate-id',
  ],
  ['an id twice', { op: 'insert', file, path: ['things'], value: item('a', 4), after: null }, 'duplicate-id'],
  ['an item without an id', { op: 'insert', file, path: ['things'], value: 4, after: null }, 'invalid-result'],
  [
    'a place after an item that is gone',
    { ...things, op: 'insert', value: item('d'), after: 'z' },
    'missing-neighbour',
  ],
  ['a list that is not there', { op: 'insert', file, path: ['no'], value: item('d'), after: null }, 'missing-target'],
  [
    'an item that is gone',
    { op: 'remove', file, path: ['things', { id: 'z' }], value: 1, after: null },
    'missing-target',
  ],
  [
    'an item that was changed',
    { op: 'remove', file, path: ['things', { id: 'a' }], value: 1, after: null },
    'stale-value',
  ],
  ['a move from another place', { ...things, from: 'b' }, 'stale-value'],
  ['a move behind itself', { ...things, to: 'a' }, 'missing-neighbour'],
  ['cells of a list of things', { op: 'setCells', file, path: ['things'], cells: [] }, 'missing-target'],
]
test.each(refusals)('an edit of %s is a conflict', (_what, op, reason) => {
  expect(refusal(list, op)?.reason).toBe(reason)
})

test('an item is moved, removed and put back by its id', () => {
  expect(ids(done(list, things).files)).toBe('bca')
  const remove: AtomicOp = { op: 'remove', file, path: ['things', { id: 'c' }], value: item('c'), after: 'a' }
  // The neighbour is another one than the author saw. The op that comes back holds the real one.
  const removed = done(list, remove)
  expect(removed.ops).toEqual([{ ...remove, after: 'b' }])
  expect(done(removed.files, invertOp(removed.ops[0]!)).files).toEqual(list)
})

test('an item that gets another id is found by the new one when the edit is undone', () => {
  const op: AtomicOp = { op: 'set', file, path: ['things', { id: 'b' }, 'id'], from: 'b', to: 'z' }
  const renamed = done(list, op)
  expect(ids(renamed.files)).toBe('azc')
  expect(invertOp(op)).toEqual({ op: 'set', file, path: ['things', { id: 'z' }, 'id'], from: 'z', to: 'b' })
  expect(done(renamed.files, invertOp(op)).files).toEqual(list)
})

test('one op can paint a cell twice, and its undo gives the first number', () => {
  const tiles = yard({ tiles: [0, 0, 5] })
  const cells = [
    { index: 1, from: 0, to: 3 },
    { index: 1, from: 3, to: 4 },
  ]
  const painted = done(tiles, { op: 'setCells', file, path: ['tiles'], cells })
  expect(painted.files).toEqual(yard({ tiles: [0, 4, 5] }))
  expect(done(painted.files, invertOp(painted.ops[0]!)).files).toEqual(tiles)
  const outside = [{ index: 3, from: 0, to: 1 }]
  expect(refusal(tiles, { op: 'setCells', file, path: ['tiles'], cells: outside })?.path).toEqual(['tiles', 3])
})

test('the difference of two lists names the items, with as few moves as possible', () => {
  const before = yard({ things: ['a', 'b', 'c', 'd', 'e'].map((id) => item(id)) })
  const after = yard({ things: [item('e'), item('a'), item('n'), item('c', 7), item('d')] })
  expect(diffFiles(before, after)).toEqual([
    { op: 'remove', file, path: ['things', { id: 'b' }], value: item('b'), after: 'a' },
    { op: 'set', file, path: ['things', { id: 'c' }, 'x'], from: 0, to: 7 },
    { op: 'move', file, path: ['things'], id: 'e', from: 'd', to: null },
    { op: 'insert', file, path: ['things'], value: item('n'), after: 'a' },
  ])
})

const zeros = (length: number) => Array.from({ length }, () => 0)
test('a short list of plain values is one value, and a long one changes cell by cell', () => {
  expect(diffFiles(yard({ tags: ['a'] }), yard({ tags: ['a', 'b'] }))).toEqual([
    { op: 'set', file, path: ['tags'], from: ['a'], to: ['a', 'b'] },
  ])
  const short = diffFiles(yard({ row: zeros(64) }), yard({ row: zeros(64).with(2, 1) }))
  expect(short.map(({ op }) => op)).toEqual(['set'])
  const cells = [{ index: 2, from: 0, to: 1 }]
  expect(diffFiles(yard({ row: zeros(65) }), yard({ row: zeros(65).with(2, 1) }))).toEqual([
    { op: 'setCells', file, path: ['row'], cells },
  ])
  // A new one gets its room first, also inside a new record.
  expect(diffFiles(yard({ blocks: {} }), yard({ blocks: { '0,0': { tiles: zeros(65).with(2, 1) } } }))).toEqual([
    { op: 'set', file, path: ['blocks', '0,0'], to: {} },
    { op: 'set', file, path: ['blocks', '0,0', 'tiles'], to: zeros(65) },
    { op: 'setCells', file, path: ['blocks', '0,0', 'tiles'], cells },
  ])
})
