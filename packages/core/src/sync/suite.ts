import { assetDigest } from '../assets/digest.ts'
import type { Sha256, Transaction } from '../edits/types.ts'
import { submitWithBlobs } from './port.ts'
import type { SyncPort } from './types.ts'

/**
 * Runs against a fresh project without taking a dependency on a particular test runner.
 * @param makePort - Creates a sync endpoint for testing.
 */
export async function syncPortSuite(makePort: () => SyncPort | Promise<SyncPort>): Promise<void> {
  const port = await makePort()
  const file = 'messages/en.json'
  const bytes = new Uint8Array([1, 2, 3])
  const hash = assetDigest(bytes) as Sha256
  const first: Transaction = {
    id: 'first',
    label: 'Add words',
    author: 'one',
    base: 0,
    blobs: [hash],
    ops: [{ op: 'createFile', file, value: { hello: 'Hello' } }],
  }
  const edit = (id: string): Transaction => ({
    id,
    label: 'Edit words',
    author: id,
    base: 1,
    ops: [{ op: 'set', file, path: ['hello'], from: 'Hello', to: id }],
  })
  const events: number[] = []
  const unsubscribe = port.subscribe((event) => {
    if (event.type === 'committed') events.push(event.committed.revision)
  })
  try {
    const start = await port.open('suite')
    if (start.revision !== 0) throw Error('Expected a fresh project')
    const refused = await port.submit(first)
    if (refused.ok || refused.conflicts[0]?.reason !== 'missing-blob') throw Error('Missing blob was accepted')
    const rejected = await port.writeBlob(hash, new Uint8Array()).then(
      () => false,
      () => true,
    )
    if (!rejected) throw Error('Wrong blob digest was accepted')
    const result = await submitWithBlobs(port, first, () => bytes)
    await port.writeBlob(hash, bytes)
    if (!result.ok || result.revision !== 1 || assetDigest(await port.readBlob(hash)) !== hash)
      throw Error('Blob upload failed')
    const [left, right] = await Promise.all([port.submit(edit('Hi')), port.submit(edit('Welcome'))])
    if (!left.ok || right.ok || right.newer[0]?.revision !== 2 || right.conflicts[0]?.found !== 'Hi')
      throw Error('Concurrent edits lost a conflict')
    const duplicate = await port.submit(first)
    if (!duplicate.ok || duplicate.revision !== 1 || events.join() !== '1,2') throw Error('Duplicate commit')
    unsubscribe()
    const opened = await port.open('suite', 1)
    const entries = await port.history({ from: 1, to: 2 })
    if (
      opened.revision !== 2 ||
      opened.since?.length !== 1 ||
      JSON.stringify(opened.files.get(file)) !== '{"hello":"Hi"}' ||
      entries.map((entry) => entry.revision).join() !== '1,2'
    )
      throw Error('Snapshot or history lost a commit')
  } finally {
    await port.close()
  }
}
