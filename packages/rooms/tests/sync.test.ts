import { expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import {
  assetDigest,
  syncHash,
  syncPortSuite,
  type Sha256,
  type SyncEvent,
  type Transaction,
} from '@automataframework/core'
import {
  authoritativeLog,
  durableLogStorage,
  memoryBlobStore,
  memoryLogStorage,
  r2BlobStore,
  syncClients,
} from '../src/sync.ts'

const file = 'messages/en.json'
const other = 'messages/es.json'
const bytes = new Uint8Array([7])
const hash = assetDigest(bytes) as Sha256
const create: Transaction = {
  id: 'start',
  author: 'one',
  label: 'start',
  base: 0,
  ops: [{ op: 'createFile', file, value: { word: 'first' } }],
}
function edit(id: string, from: string, to: string, key = 'word', path = file): Transaction {
  return { id, author: 'one', label: id, base: 1, ops: [{ op: 'set', file: path, path: [key], from, to }] }
}
function project(storage = memoryLogStorage(), blobs = memoryBlobStore()) {
  const log = authoritativeLog(storage, blobs, new Map())
  const connect = syncClients(log, blobs)
  return { storage, log, client: (id: string) => connect({ id, name: id }) }
}

test('the authoritative client satisfies SyncPort', () => syncPortSuite(() => project().client('one')))

test('a waiting blob check orders conflicting submits and Git imports', async () => {
  const gate = Promise.withResolvers<void>()
  const started = Promise.withResolvers<void>()
  const { log } = project(memoryLogStorage(), {
    ...memoryBlobStore(),
    async has() {
      started.resolve()
      await gate.promise
      return true
    },
  })
  await log.submit(create)
  const first = log.submit({ ...edit('a', 'first', 'a'), blobs: [hash] })
  await started.promise
  const second = log.submit(edit('b', 'first', 'b'))
  const baseFiles = log.open().files
  const git = log.reconcile({
    baseFiles,
    mark: { revision: 1, contentHash: syncHash(baseFiles) },
    files: new Map([[file, { word: 'c' }]]),
  })
  await Promise.resolve()
  expect(log.open().revision).toBe(1)
  gate.resolve()
  expect(await first).toEqual({ ok: true, revision: 2 })
  expect(await second).toMatchObject({ ok: false, revision: 2, conflicts: [{ found: 'a' }] })
  expect(await git).toMatchObject({ ok: true, accepted: [], conflicts: [{ file }] })
})

test('three clients converge on 1000 mixed submits across delayed blob checks', async () => {
  const blobs = memoryBlobStore()
  await blobs.write(hash, bytes)
  const { client, log } = project(memoryLogStorage(), {
    ...blobs,
    async has(key) {
      await Promise.resolve()
      return blobs.has(key)
    },
  })
  const clients = ['a', 'b', 'c'].map(client)
  const observed = clients.map(() => [] as number[])
  await Promise.all(
    clients.map((port, index) => {
      port.subscribe((event) => {
        if (event.type === 'committed') observed[index]!.push(event.committed.revision)
      })
      return port.open('game')
    }),
  )
  const pending = Array.from({ length: 1000 }, (_, index) => {
    const slot = index % 3
    const author = String(slot)
    const path = 'messages/' + author + '.json'
    const step = Math.floor(index / 3)
    const transaction = step
      ? edit(String(index), String(step - 1), String(step), 'word', path)
      : { ...create, id: String(index), ops: [{ op: 'createFile' as const, file: path, value: { word: '0' } }] }
    return clients[slot]!.submit({ ...transaction, author, ...(index % 5 === 0 && { blobs: [hash] }) })
  })
  expect((await Promise.all(pending)).every((result) => result.ok)).toBe(true)
  const revisions = Array.from({ length: 1000 }, (_, index) => index + 1)
  for (const seen of observed) expect(seen).toEqual(revisions)
  const expected = log.open()
  expect(expected.files.get('messages/0.json')).toEqual({ word: '333' })
  expect(await Promise.all(clients.map((port) => port.open('game')))).toEqual(clients.map(() => expected))
})

test('a compacted client rebases dependent edits and reports conflicts without losing work', async () => {
  const { storage, log, client } = project()
  const port = client('one')
  await port.open('game')
  await port.submit(create)
  port.disconnect()
  const local = port.submit({
    ...edit('local', 'first', 'second'),
    ops: [{ op: 'set', file, path: ['remote'], to: 'here' }, ...edit('x', 'first', 'second').ops],
  })
  const next = port.submit(edit('next', 'second', 'third'))
  const clash = port.submit(edit('clash', 'first', 'mine'))
  await log.submit({ ...create, id: 'remote', ops: [{ op: 'set', file, path: ['remote'], to: 'here' }] })
  storage.compact()
  const retry = port.submit(create)
  const snapshot = await port.open('game', 1)
  expect(await retry).toEqual({ ok: true, revision: 1 })
  expect(snapshot.since).toBe('tooOld')
  expect(snapshot.files.get(file)).toEqual({ word: 'first', remote: 'here' })
  expect(await local).toEqual({ ok: true, revision: 3 })
  expect(await next).toEqual({ ok: true, revision: 4 })
  expect(await clash).toMatchObject({ ok: false, conflicts: [{ found: 'third' }] })
  expect(log.open().files.get(file)).toEqual({ word: 'third', remote: 'here' })
  expect(log.open(2).since).toMatchObject([{ transaction: { base: 2 } }, { transaction: { base: 3 } }])
  expect(await log.submit(create)).toEqual({ ok: true, revision: 1 })
})

test('presence leaves with the client and never changes history', async () => {
  const { client, log } = project()
  const one = client('one'),
    two = client('two')
  const events: SyncEvent[] = []
  one.subscribe((event) => events.push(event))
  await one.open('game')
  await two.open('game')
  two.present({ cursor: 5 })
  expect(events.at(-1)).toMatchObject({ people: [{ id: 'one' }, { id: 'two', data: { cursor: 5 } }] })
  await two.close()
  expect(events.at(-1)).toMatchObject({ people: [{ id: 'one' }] })
  expect(log.open().revision).toBe(0)
})

test('UTF-8 transaction and resulting file limits reject before any row is written', async () => {
  const { log } = project()
  const chunk = 'é'.repeat(250_000)
  expect(await log.submit({ ...create, label: chunk + chunk })).toMatchObject({
    ok: false,
    conflicts: [{ reason: 'too-large' }],
  })
  expect(await log.submit({ ...create, ops: [{ op: 'createFile', file, value: { word: chunk } }] })).toEqual({
    ok: true,
    revision: 1,
  })
  const result = await log.submit({
    ...create,
    id: 'too-big',
    ops: [
      { op: 'createFile', file: other, value: {} },
      { op: 'set', file, path: ['more'], to: chunk },
    ],
  })
  expect(result).toMatchObject({ ok: false, conflicts: [{ reason: 'too-large', file }] })
  expect(log.open().files.size).toBe(1)
  expect(log.open().revision).toBe(1)
})

test('retrying Git decisions after compaction preserves later edits to both files', async () => {
  const { log, storage } = project()
  const baseFiles = new Map()
  const mark = { revision: 0, contentHash: syncHash(baseFiles) }
  const words = (word: string) =>
    new Map([
      [file, { word }],
      [other, { word }],
    ])
  await log.reconcile({ baseFiles, mark, files: words('first') })
  const request = {
    baseFiles,
    mark,
    files: words('git'),
    resolutions: { [file]: { merged: { word: 'both' } }, [other]: 'log' as const },
  }
  await log.reconcile(request)
  await log.submit(edit('one', 'both', 'later'))
  await log.submit(edit('two', 'first', 'later', 'word', other))
  storage.compact()
  await log.reconcile(request)
  expect(log.open()).toEqual({ revision: 5, files: words('later') })
})

test('SQLite reopens compacted files and ids and rolls back failed writes', async () => {
  const db = new Database(':memory:')
  const storage = durableLogStorage({
    sql: { exec: (query, ...values) => db.query<Record<string, unknown>, (string | number)[]>(query).all(...values) },
    transactionSync: (run) => db.transaction(run)(),
  })
  const { log } = project(storage)
  await log.submit(create)
  storage.compact()
  expect(() =>
    storage.transaction((rows) => {
      rows.writeFile(file, undefined)
      throw Error('interrupted')
    }),
  ).toThrow('interrupted')
  const reopened = project(storage).log
  expect(reopened.open(0)).toEqual({ revision: 1, since: 'tooOld', files: new Map([[file, { word: 'first' }]]) })
  expect(await reopened.submit(create)).toEqual({ ok: true, revision: 1 })
  await reopened.submit(edit('next', 'first', 'second'))
  expect(reopened.open(1).since).toMatchObject([{ revision: 2 }])
  db.close()
})

test('R2 uses a conditional create and checks the digest in both directions', async () => {
  const objects = new Map<string, Uint8Array>()
  let writes = 0
  const store = r2BlobStore({
    async head(key) {
      return objects.get(key)
    },
    async get(key) {
      const value = objects.get(key)
      return value
        ? {
            async arrayBuffer() {
              return value.slice().buffer
            },
          }
        : null
    },
    async put(key, value, options) {
      expect(options.onlyIf.etagDoesNotMatch).toBe('*')
      if (objects.has(key)) return null
      objects.set(key, value)
      writes++
      return {}
    },
  })
  await expect(store.write(hash, new Uint8Array())).rejects.toThrow('SHA-256')
  await Promise.all([store.write(hash, bytes), store.write(hash, bytes)])
  expect(writes).toBe(1)
  expect(await store.read(hash)).toEqual(bytes)
  objects.set('blobs/' + hash, new Uint8Array())
  await expect(store.read(hash)).rejects.toThrow('SHA-256')
})
