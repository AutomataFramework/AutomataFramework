import { expect, test } from 'bun:test'
import {
  type AtomicOp,
  type Committed,
  type ContentFiles,
  type Json,
  type Transaction,
  applyTransaction,
  commitTransaction,
  coreKinds,
  invertTransaction,
  projectKinds,
  rebase,
  revertGroup,
} from '../../../src/index.ts'

const file = 'content/yard.json'
const shape: object = {
  properties: {
    speed: { type: 'number', default: 1 },
    name: { type: 'string' },
    things: { type: 'array', items: { type: 'object' } },
    blocks: { type: 'object', additionalProperties: { type: 'array', items: { type: 'integer' } } },
  },
  type: 'object',
  additionalProperties: false,
}
const kinds = projectKinds(coreKinds, { yard: shape })
const yard = (value: Record<string, Json>): ContentFiles =>
  new Map([[file, { format: 1, id: 'yard', kind: 'yard', ...value }]])
const item = (id: string, x = 0) => ({ id, x })
const items = (...names: string[]) => yard({ things: names.map((id) => item(id)) })
const zeros = Array.from({ length: 70 }, () => 0)
const transaction = (id: string, ...ops: AtomicOp[]): Transaction => ({ id, base: 0, author: 'ann', label: id, ops })
const set = (path: string[], from?: Json, to?: Json): AtomicOp => ({
  op: 'set',
  file,
  path,
  ...(from !== undefined && { from }),
  ...(to !== undefined && { to }),
})
const paint = (index: number, to: number, from = 0): AtomicOp => {
  return { op: 'setCells', file, path: ['blocks', 'one'], cells: [{ index, from, to }] }
}
const room = set(['blocks', 'one'], undefined, zeros)
const insert = (id: string, after: string | null): AtomicOp => {
  return { op: 'insert', file, path: ['things'], value: item(id), after }
}
const remove = (id: string, after: string | null): AtomicOp => {
  return { op: 'remove', file, path: ['things', { id }], value: item(id), after }
}

function apply(files: ContentFiles, ...ops: AtomicOp[]) {
  const applied = applyTransaction(files, transaction('one', ...ops), kinds)
  if (!applied.ok) throw new Error(JSON.stringify(applied.conflicts))
  return applied
}
function history(files: ContentFiles, ...transactions: Transaction[]) {
  let log = { files, history: [] as readonly Committed[] }
  for (const one of transactions) {
    const committed = commitTransaction(log, one, kinds, '2026-12-24T00:00:00.000Z')
    if (!committed.ok) throw new Error(JSON.stringify(committed.conflicts))
    log = committed.log
  }
  return log
}
const grouped = (one: Transaction): Transaction => ({ ...one, group: { id: 'task', label: 'Build the yard' } })
const thingsOf = (files: ContentFiles) =>
  (files.get(file) as { things: { id: string }[] }).things.map(({ id }) => id).join('')

test('what is stored is in the one form, so its undo is exact', () => {
  const files = yard({ name: 'old' })
  // A default, an accent in two signs and -0 are written in their one form.
  const applied = apply(files, set(['speed'], undefined, 1), set(['name'], 'old', 'cafe\u0301'))
  expect(applied.files).toEqual(yard({ name: 'caf\u00e9' }))
  expect(applied.ops).toEqual([set(['name'], 'old', 'caf\u00e9')])
  const undo = invertTransaction(transaction('one', ...applied.ops), 'two', 1)
  expect(undo).toMatchObject({ id: 'two', base: 1, author: 'ann', label: 'Undo: one' })
  expect(apply(applied.files, ...undo.ops).files).toEqual(files)
  expect(Object.is((apply(files, set(['speed'], undefined, -0)).files.get(file) as { speed: number }).speed, 0)).toBe(
    true,
  )
})

const text = (value: unknown) => JSON.stringify(value)
test('what an op adds has its keys in the order of the file, and the op stays what it is', () => {
  const words = 'messages/en.json'
  const given: Json = { z: 'Z', a: 'A' }
  const made = apply(new Map(), { op: 'createFile', file: words, value: given })
  expect(text(made.ops)).toBe(text([{ op: 'createFile', file: words, value: { a: 'A', z: 'Z' } }]))
  expect(text([...made.files.values()])).toBe('[{"a":"A","z":"Z"}]')
  const files = yard({ things: [item('a')] })
  const applied = apply(
    files,
    { op: 'renameFile', file, to: 'content/park.json' },
    { op: 'set', file: 'content/park.json', path: ['blocks'], to: { two: [2], one: [1] } },
    { op: 'insert', file: 'content/park.json', path: ['things'], value: { x: 1, id: 'b' }, after: 'a' },
  )
  expect(applied.ops.map(({ op }) => op)).toEqual(['renameFile', 'set', 'insert'])
  expect(text(applied.ops)).toContain('"to":{"one":[1],"two":[2]}')
  expect(text(applied.ops)).toContain(text((applied.files.get('content/park.json') as { things: Json[] }).things[1]))
  const undo = invertTransaction(transaction('one', ...applied.ops), 'two', 1)
  expect(apply(applied.files, ...undo.ops).files).toEqual(files)
})

test('two ops on one path are undone in the opposite order', () => {
  const files = yard({ name: 'a' })
  const applied = apply(files, set(['name'], 'a', 'b'), set(['name'], 'b', 'c'))
  const undo = invertTransaction(transaction('one', ...applied.ops), 'two', 1)
  expect(apply(applied.files, ...undo.ops).files).toEqual(files)
})

test('the end of a transaction is checked and not its middle', () => {
  const wrong = set(['speed'], undefined, 'fast')
  const refused = applyTransaction(yard({}), transaction('one', wrong), kinds)
  expect(refused).toMatchObject({
    ok: false,
    conflicts: [{ index: 0, reason: 'invalid-result', file, path: ['speed'] }],
  })
  if (refused.ok) throw new Error('It was not refused.')
  expect(refused.conflicts[0]?.problems?.[0]?.message).toBe('"speed" should be a number, not "fast".')
  expect(apply(yard({}), wrong, set(['speed'], 'fast', 2)).files).toEqual(yard({ speed: 2 }))
})

const firstProblem = (name: string, value: Json) => {
  const refused = applyTransaction(new Map(), transaction('one', { op: 'createFile', file: name, value }), kinds)
  return refused.ok ? undefined : refused.conflicts[0]?.problems?.[0]
}

test('a file of an unknown kind, or in an older format, is refused with a way to go on', () => {
  expect(firstProblem(file, { format: 1, id: 'yard', kind: 'garden' })?.message).toBe('No kind "garden" is known.')
  expect(firstProblem(file, [])?.message).toBe(`${file} does not say its kind.`)
  const old = { format: 1, id: 'game', name: 'Game', size: [1, 1], languages: ['en'], start: 'play', kinds: [] }
  expect(firstProblem('automata.json', { ...old, content: [], assets: [] })?.fix).toBe(
    'Run `automata check --write` first.',
  )
  expect(firstProblem('messages/en.json', { play: 'Play' })).toBeUndefined()
})

test('an edit checks the notes header against the area, including the slash in its id', () => {
  const path = 'messages/shop/notes.json'
  const notes = { format: 1, id: 'shop/notes', kind: 'messageNotes', texts: {} }
  expect(firstProblem(path, notes)).toBeUndefined()
  expect(firstProblem(path, { ...notes, kind: 'messages' })?.path).toEqual(['kind'])
  expect(firstProblem(path, { ...notes, id: 'notes' })?.path).toEqual(['id'])
  expect(firstProblem(file, { format: 1, id: 'shop/notes', kind: 'yard' })?.path).toEqual(['id'])
})

test('a transaction over 1 MB is refused', () => {
  const large = applyTransaction(yard({}), transaction('one', set(['name'], undefined, 'é'.repeat(500_000))), kinds)
  expect(large).toMatchObject({ ok: false, conflicts: [{ index: 0, reason: 'too-large', file }] })
  expect(applyTransaction(yard({}), transaction('one', set(['name'], undefined, 'é'.repeat(400_000))), kinds).ok).toBe(
    true,
  )
})

test('two people make one block and paint in it', () => {
  const files = yard({ blocks: {} })
  const mine = transaction('mine', room, paint(1, 4))
  const theirs = transaction('theirs', room, paint(2, 5))
  const after = apply(files, ...theirs.ops).files
  const { rebased, conflicts } = rebase([mine], [theirs], after)
  expect(conflicts).toEqual([])
  expect(rebased[0]?.ops).toEqual([paint(1, 4)])
  expect(apply(after, ...rebased[0]!.ops).files).toEqual(yard({ blocks: { one: zeros.with(1, 4).with(2, 5) } }))
  // Two tiles in one cell are a conflict, and one tile twice is not.
  const cell = rebase([transaction('mine', room, paint(2, 4))], [theirs], after)
  expect(cell.conflicts).toMatchObject([{ conflict: { index: 1, reason: 'stale-value', expected: 0, found: 5 } }])
  expect(rebase([transaction('mine', room, paint(2, 5))], [theirs], after).rebased[0]?.ops).toEqual([])
})

test('work that somebody else did already is left out, and a name that changed is a conflict', () => {
  const files = items('a', 'b')
  const gone = transaction('theirs', remove('a', null))
  const mine = transaction('mine', remove('a', null))
  expect(rebase([mine], [gone], apply(files, ...gone.ops).files).rebased[0]?.ops).toEqual([])
  const op: AtomicOp = { op: 'set', file, path: ['things', { id: 'a' }, 'id'], from: 'a', to: 'z' }
  const renamed = transaction('theirs', op)
  expect(rebase([mine], [renamed], apply(files, op).files).conflicts).toMatchObject([
    { transaction: 'mine', conflict: { reason: 'missing-target' } },
  ])
})

test('an insert of something that is no item is a conflict, and not an error', () => {
  for (const value of [null, 3, [], {}, { id: 1 }] satisfies Json[]) {
    const mine = transaction('mine', { op: 'insert', file, path: ['things'], value, after: null })
    expect(rebase([mine], [], items('a'))).toMatchObject({
      rebased: [],
      conflicts: [{ transaction: 'mine', conflict: { index: 0, reason: 'invalid-result', path: ['things'] } }],
    })
  }
})

const moveC = (from: string | null, to: string | null): AtomicOp => {
  return { op: 'move', file, path: ['things'], id: 'c', from, to }
}

test('an item is moved also when it has another neighbour now, but not when somebody else moved it', () => {
  const files = items('a', 'b', 'c')
  const mine = transaction('mine', moveC('b', null))
  const added = transaction('theirs', insert('n', 'b'))
  const { rebased } = rebase([mine], [added], apply(files, ...added.ops).files)
  expect(rebased[0]?.ops).toEqual([moveC('n', null)])
  const moved = transaction('theirs', moveC('b', 'a'))
  expect(rebase([mine], [moved], apply(files, ...moved.ops).files).conflicts).toHaveLength(1)
})

test('a transaction that depends on one with a conflict is left out too', () => {
  const files = yard({ name: 'a' })
  const local = [
    transaction('first', set(['name'], 'a', 'b')),
    transaction('second', set(['name'], 'b', 'c')),
    transaction('third', set(['speed'], undefined, 3)),
  ]
  const theirs = transaction('theirs', set(['name'], 'a', 'z'))
  const { rebased, conflicts } = rebase(local, [theirs], apply(files, ...theirs.ops).files)
  expect(rebased.map(({ id }) => id)).toEqual(['third'])
  expect(conflicts.map((one) => one.transaction)).toEqual(['first', 'second'])
})

test('a whole group is undone, and other work stays', () => {
  const log = history(
    yard({ name: 'a', blocks: {} }),
    grouped(transaction('one', set(['name'], 'a', 'b'), room, paint(1, 4))),
    transaction('other', set(['speed'], undefined, 3), paint(2, 5)),
    grouped(transaction('two', set(['things'], undefined, []), insert('a', null))),
  )
  const undone = revertGroup(log.history, 'task', log.files, kinds)
  if (!undone.ok) throw new Error(JSON.stringify(undone.conflicts))
  expect(undone.transaction).toMatchObject({ base: 3, author: 'ann', label: 'Undo: Build the yard' })
  // The room for the block stays, because somebody else painted there.
  const files = apply(log.files, ...undone.transaction.ops).files
  expect(files).toEqual(yard({ name: 'a', speed: 3, blocks: { one: zeros.with(2, 5) } }))
  // Undoing it again finds nothing to do.
  const again = revertGroup(log.history, 'task', files, kinds)
  expect(again).toMatchObject({ ok: true, transaction: { ops: [] } })
  expect(() => revertGroup(log.history, 'none', files, kinds)).toThrow(
    'The log has no transaction of the group "none".',
  )
})

test('a later edit to the same place stops the undo of a group', () => {
  const log = history(
    yard({ name: 'a' }),
    grouped(transaction('one', set(['name'], 'a', 'b'))),
    transaction('later', set(['name'], 'b', 'z')),
  )
  expect(revertGroup(log.history, 'task', log.files, kinds)).toMatchObject({
    ok: false,
    conflicts: [{ reason: 'stale-value', path: ['name'], expected: 'b', found: 'z' }],
  })
})

test('an item comes back at the end when its neighbour is gone, and the label says so', () => {
  const log = history(
    items('a', 'b', 'c'),
    grouped(transaction('one', remove('b', 'a'))),
    transaction('two', remove('a', null)),
  )
  const undone = revertGroup(log.history, 'task', log.files, kinds)
  if (!undone.ok) throw new Error(JSON.stringify(undone.conflicts))
  expect(thingsOf(apply(log.files, ...undone.transaction.ops).files)).toBe('cb')
  expect(undone.transaction.label).toBe('Undo: Build the yard (items put at the end of their list: 1)')
})
