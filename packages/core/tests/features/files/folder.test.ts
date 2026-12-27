import { expect, test } from 'bun:test'
import { type Transaction, type Sha256, assetDigest, memoryFolder, syncPortSuite } from '@automataframework/core'
import { type FolderEntry, folderSync } from '../../../../tools/src/sync/index.ts'

const kinds = new Map()
const bytes = (hello: string) => new TextEncoder().encode(JSON.stringify({ hello }))
const english = 'messages/en.json'
const spanish = 'messages/es.json'
const french = 'messages/fr.json'
const project = () => memoryFolder({ [english]: bytes('old'), [spanish]: bytes('old'), [french]: bytes('old') })
const edit: Transaction = {
  id: 'both',
  author: 'writer',
  label: 'Change words',
  base: 0,
  ops: [english, spanish].map((file) => ({ op: 'set' as const, file, path: ['hello'], from: 'old', to: 'new' })),
}
const replace: Transaction = {
  ...edit,
  ops: [...edit.ops, { op: 'deleteFile', file: french, value: { hello: 'old' } }],
}

test('the folder port passes the shared sync contract', () => syncPortSuite(() => folderSync(memoryFolder(), kinds)))

test('every interrupted write recovers either the old project or the entire transaction', async () => {
  const complete = project()
  const port = await folderSync(complete, kinds)
  await port.submit(replace)
  await port.close()
  expect(complete.writes).toBeGreaterThan(6)
  // oxlint-disable no-await-in-loop -- reopen each interrupted project in order
  for (let stop = 1; stop <= complete.writes; stop++) {
    const folder = project()
    const first = await folderSync(folder, kinds)
    folder.stopAfter(stop)
    await expect(first.submit(replace)).rejects.toThrow('Folder stopped')
    await first.close()
    const expected = stop < 3 ? 'old' : 'new'
    for (let round = 0; round < 2; round++) {
      const reopened = await folderSync(folder, kinds)
      const { files, revision } = await reopened.open('game')
      expect([files.get(english), files.get(spanish)], 'write ' + stop).toEqual([
        { hello: expected },
        { hello: expected },
      ])
      expect(files.has(french)).toBe(stop < 3)
      expect(revision).toBe(stop < 3 ? 0 : 1)
      expect(await folder.list('.automata/journal')).toEqual([])
      await reopened.close()
    }
  }
  // oxlint-enable no-await-in-loop
})

test('replaying a committed journal preserves and reports an intervening file edit', async () => {
  const folder = project()
  const port = await folderSync(folder, kinds)
  folder.stopAfter(3)
  await expect(port.submit(edit)).rejects.toThrow('Folder stopped')
  const entries: readonly FolderEntry[] = await folder.list('.automata/journal/both')
  expect(entries.map((entry) => entry.path)).toContain('.automata/journal/both/commit.json')
  await folder.writeWhole(english, bytes('outside'))
  const again = await folderSync(folder, kinds)
  expect(await folder.read(english)).toEqual(bytes('outside'))
  const snapshot = await again.open('game')
  expect(snapshot.files.get(english)).toEqual({ hello: 'outside' })
  expect(snapshot.files.get(spanish)).toEqual({ hello: 'new' })
  expect((await again.history({ from: 1, to: 10 })).map((row) => row.transaction.author)).toEqual(['writer', 'files'])
  expect(await again.submit(edit)).toEqual({ ok: true, revision: 1 })
  await again.close()
  const final = await folderSync(folder, kinds)
  expect((await final.open('game', 0)).since).toBe('tooOld')
  expect(await final.history({ from: 1, to: 2 })).toHaveLength(2)
  await final.close()
})

test('a second crash during recovery records the intervening edit only once', async () => {
  const folder = project()
  const first = await folderSync(folder, kinds)
  folder.stopAfter(3)
  await expect(first.submit(edit)).rejects.toThrow('Folder stopped')
  await folder.writeWhole(english, bytes('outside'))
  folder.stopAfter(4)
  await expect(folderSync(folder, kinds)).rejects.toThrow('Folder stopped')
  const port = await folderSync(folder, kinds)
  expect((await port.history({ from: 1, to: 10 })).map((entry) => entry.transaction.author)).toEqual([
    'writer',
    'files',
  ])
  expect((await port.open('game')).files.get(english)).toEqual({ hello: 'outside' })
  expect(await folder.list('.automata/journal')).toEqual([])
  await port.close()
})

test('the watcher ignores journal and self writes and imports outside edits exactly once', async () => {
  const folder = project()
  const port = await folderSync(folder, kinds)
  const authors: string[] = []
  port.subscribe((event) => {
    if (event.type === 'committed') authors.push(event.committed.transaction.author)
  })
  await port.submit(edit)
  await folder.writeWhole('.automata/held/test.json', bytes('ignored'))
  await folder.writeWhole(english, await folder.read(english))
  await folder.writeWhole(english, bytes('outside'))
  await port.history({ from: 1, to: 10 })
  expect(authors).toEqual(['writer', 'files'])
  expect((await port.open('game')).revision).toBe(2)
  await port.close()
})

test('assets already on disk are found by digest', async () => {
  const content = bytes('asset')
  const port = await folderSync(memoryFolder({ 'assets/old.png': content }), kinds)
  const hash = assetDigest(content) as Sha256
  expect(await port.missingBlobs([hash])).toEqual([])
  expect(await port.readBlob(hash)).toEqual(content)
  await port.close()
})

test('the public sync entry bundles for browsers without Node modules', async () => {
  const built = await Bun.build({
    entrypoints: [Bun.resolveSync('@automataframework/tools/sync', import.meta.dir)],
    target: 'browser',
  })
  expect(built.success).toBe(true)
  expect(built.outputs.length).toBeGreaterThan(0)
  for (const text of await Promise.all(built.outputs.map((item) => item.text()))) {
    expect(text).not.toMatch(/['"]node:/)
    expect(text).toContain('packZip')
  }
})
