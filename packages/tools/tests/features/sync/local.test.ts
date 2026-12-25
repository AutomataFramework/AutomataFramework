import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type Transaction, applyTransaction, contentHash, kindOf, syncPortSuite } from '@automataframework/core'
import { liveContent, nodeFolder } from '../../../src/index.ts'
import { readProject } from '../../../src/export/read-project.ts'
import { gate } from '../../../src/export/check.ts'
import { asWritten, templateGame } from '../../lib/tools.ts'

test('a real folder passes the port contract and rejects paths outside its root', async () => {
  const root = mkdtempSync(join(tmpdir(), 'sync-'))
  const folder = nodeFolder(root)
  const invalid = ['../escape.json', 'C:/escape.json', 'a/../../escape.json', '/escape.json']
  await Promise.all(
    invalid.map((path) => expect(folder.writeWhole(path, new Uint8Array())).rejects.toThrow('Invalid folder path')),
  )
  await syncPortSuite(() => liveContent(root, new Map()))
  expect(await folder.list('.automata/journal')).toEqual([])
})

test('code, JSON, the CLI and a live sync port give the same edit hash', async () => {
  const root = templateGame()
  const key = 'content/yard.json'
  const path = join(root, 'public', key)
  const original = readFileSync(path, 'utf8')
  const { files, kinds } = readProject(root, (await gate(root)).kinds)
  const transaction: Transaction = {
    id: 'coin',
    author: 'editor',
    label: 'Move the coin',
    base: 0,
    ops: [{ op: 'set', file: key, path: ['objects', { id: 'coin' }, 'position2D', 'x'], from: 260, to: 250 }],
  }
  const kind = kindOf(key, files.get(key)!, kinds)!
  const applied = applyTransaction(files, transaction, kinds)
  if (!applied.ok) throw Error(JSON.stringify(applied.conflicts))
  const hash = contentHash(kind, applied.files.get(key))
  const disk = () => contentHash(kind, JSON.parse(readFileSync(path, 'utf8')))
  expect(hash).not.toBe(disk())
  const json = JSON.parse(original)
  json.objects[1].position2D.x = 250
  writeFileSync(path, JSON.stringify(json))
  expect(disk()).toBe(hash)
  writeFileSync(path, original)
  expect((await asWritten(root, ['edit', '--ops', JSON.stringify(transaction.ops)])).code).toBe(0)
  expect(disk()).toBe(hash)
  writeFileSync(path, original)
  const port = await liveContent(root)
  try {
    expect(await port.submit(transaction)).toEqual({ ok: true, revision: 1 })
    expect(disk()).toBe(hash)
    expect(contentHash(kind, (await port.open(root)).files.get(key))).toBe(hash)
    const changed = Promise.withResolvers<string>()
    port.subscribe((event) => {
      if (event.type === 'committed') changed.resolve(event.committed.transaction.author)
    })
    writeFileSync(path, original)
    expect(await changed.promise).toBe('files')
    expect((await port.open(root)).revision).toBe(2)
  } finally {
    await port.close()
  }
}, 15000)
