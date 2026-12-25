import { expect, test } from 'bun:test'
import { z } from 'zod'
import {
  type ContentFiles,
  type Sha256,
  type SyncEvent,
  type Transaction,
  field,
  kind,
  memorySync,
  syncHash,
  syncPortSuite,
} from '../../../src/index.ts'

test('the reference port passes the shared sync contract', () => syncPortSuite(memorySync))

const english = 'messages/en.json'
const spanish = 'messages/es.json'
const words = (hello: string, hola: string): ContentFiles =>
  new Map([
    [english, { hello }],
    [spanish, { hello: hola }],
  ])
const edit = (from: string, to: string, base: number, file = english): Transaction => ({
  id: to,
  label: to,
  base,
  author: 'writer',
  ops: [{ op: 'set', file, path: ['hello'], from, to }],
})

test('memory history records the injected clock and preserves it on duplicate submits', async () => {
  let time = 'first'
  const port = memorySync(new Map(), () => time)
  const add: Transaction = {
    id: 'word',
    base: 0,
    author: 'editor',
    label: 'Say hello',
    ops: [{ op: 'createFile', file: english, value: { hello: 'Hi' } }],
  }
  await port.submit(add)
  time = 'second'
  await port.submit(add)
  expect((await port.history({ from: 1, to: 2 })).map((entry) => entry.time)).toEqual(['first'])
  await port.close()
})

test('presence reaches subscribers without entering snapshots or history', async () => {
  const port = memorySync()
  const events: SyncEvent[] = []
  const leave = port.subscribe((event) => events.push(event))
  port.present!({ view: 'test' })
  leave()
  port.present!({ view: 'other' })
  expect(events).toEqual([{ type: 'presence', people: [{ id: 'local', name: 'Local', data: { view: 'test' } }] }])
  expect(await port.open('test', 0)).toEqual({ revision: 0, files: new Map(), since: [] })
  await port.close()
})

test('an open Git conflict keeps its older base through concurrent log edits and a decision', async () => {
  const port = memorySync()
  const original = words('one', 'uno')
  const empty = new Map()
  const initial = await port.reconcile({
    baseFiles: empty,
    mark: { revision: 0, contentHash: syncHash(empty) },
    files: original,
  })
  if (!initial.ok) throw Error(initial.reason)
  expect(initial.mark.revision).toBe(2)
  await port.submit(edit('one', 'two', 2))
  const first = { baseFiles: original, mark: initial.mark, files: words('git', 'dos'), commit: 'first' }
  expect(await port.reconcile({ ...first, baseFiles: empty })).toEqual({ ok: false, reason: 'wrong-base' })
  const opened = await port.reconcile(first)
  if (!opened.ok) throw Error(opened.reason)
  expect(opened.accepted).toEqual([spanish])
  expect(opened.conflicts).toMatchObject([{ file: english, conflicts: [{ expected: 'one', found: 'two' }] }])
  expect(opened.mark.open?.[0]?.commit).toBe('first')
  expect(await port.reconcile(first)).toEqual(opened)
  const next = { baseFiles: words('two', 'dos'), mark: opened.mark, files: first.files, commit: 'second' }
  await port.submit(edit('two', 'three', 4))
  await Promise.all(
    [empty, next.baseFiles].map(async (openBaseFiles) => {
      expect(await port.reconcile({ ...next, openBaseFiles })).toEqual({
        ok: false,
        reason: 'wrong-base',
        files: [english],
      })
    }),
  )
  const openBaseFiles = new Map([[english, original.get(english)!]])
  const again = await port.reconcile({ ...next, openBaseFiles })
  if (!again.ok) throw Error(again.reason)
  expect(again.mark.open).toEqual(opened.mark.open)
  expect(again.conflicts[0]?.conflicts[0]?.found).toBe('three')
  await port.submit(edit('three', 'four', 5))
  const decided = await port.reconcile({
    ...next,
    openBaseFiles,
    baseFiles: words('three', 'dos'),
    mark: again.mark,
    resolutions: { [english]: 'git' },
  })
  expect(decided).toEqual({
    ok: true,
    accepted: [english],
    conflicts: [],
    mark: { revision: 7, contentHash: syncHash(first.files) },
  })
  expect((await port.open('game')).files).toEqual(first.files)
  expect((await port.history({ from: 7, to: 7 }))[0]?.transaction.author).toBe('git')
  await port.close()
})

test('missing Git assets refuse the whole import before an independent file can land', async () => {
  const port = memorySync()
  const baseFiles = new Map()
  const sha256 = 'a'.repeat(64) as Sha256
  const files = new Map(words('git', 'dos'))
  files.set('automata.json', { assets: [{ id: 'coin', kind: 'image', path: 'assets/coin.png', sha256 }] })
  const result = await port.reconcile({ baseFiles, files, mark: { revision: 0, contentHash: syncHash(baseFiles) } })
  expect(result).toEqual({ ok: false, reason: 'missing-blobs', blobs: [sha256] })
  expect((await port.open('game')).revision).toBe(0)
  await port.close()
})

test('log and merged decisions settle different files without overwriting a later edit on retry', async () => {
  const port = memorySync()
  const baseFiles = new Map()
  const mark = { revision: 0, contentHash: syncHash(baseFiles) }
  const original = words('one', 'uno')
  await port.reconcile({ baseFiles, mark, files: original })
  const request = {
    baseFiles,
    mark,
    files: words('git', 'dos'),
    resolutions: {
      [english]: { merged: { hello: 'both' } },
      [spanish]: 'log' as const,
    },
  }
  expect(await port.reconcile(request)).toMatchObject({ ok: true, accepted: [english], conflicts: [] })
  expect((await port.open('game')).files).toEqual(words('both', 'uno'))
  await port.submit(edit('both', 'later-en', 3))
  await port.submit(edit('uno', 'later-es', 4, spanish))
  await port.reconcile(request)
  expect((await port.open('game')).files).toEqual(words('later-en', 'later-es'))
  await port.close()
})

test('new reference targets and their callers commit together', async () => {
  const level = kind({
    name: 'level',
    format: 1,
    path: 'content/{id}.json',
    schema: z.looseObject({
      next: field(z.string().optional(), { label: 'Next', reference: 'level' }),
    }),
  })
  const port = memorySync(new Map([['level', level]]))
  const files: ContentFiles = new Map([
    ['a.json', { kind: 'level', id: 'a', format: 1, next: 'b' }],
    ['b.json', { kind: 'level', id: 'b', format: 1 }],
    ['c.json', { kind: 'level', id: 'c', format: 1 }],
  ])
  const baseFiles = new Map()
  const result = await port.reconcile({ files, baseFiles, mark: { revision: 0, contentHash: syncHash(baseFiles) } })
  expect(result).toMatchObject({ ok: true, conflicts: [], mark: { revision: 2 } })
  const history = await port.history({ from: 1, to: 2 })
  expect(history.map((entry) => entry.transaction.ops.map((op) => op.file))).toEqual([['a.json', 'b.json'], ['c.json']])
  await port.close()
})
