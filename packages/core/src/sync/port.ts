import { assetDigest } from '../assets/digest.ts'
import { diffFiles } from '../edits/diff.ts'
import type { Committed, Conflict, ContentFiles, Sha256, Transaction } from '../edits/types.ts'
import { applyTransaction, type Log } from '../transactions/apply.ts'
import type { ProjectKinds } from '../transactions/check.ts'
import { assetHashes, reconcile } from './reconcile.ts'
import type { SubmitResult, SyncEvent, SyncPort } from './types.ts'

/**
 * Submits an edit with the asset blobs the server lacks.
 * @param port - Sync endpoint.
 * @param transaction - Edit to submit.
 * @param read - Reads bytes by content hash.
 */
export async function submitWithBlobs(
  port: SyncPort,
  transaction: Transaction,
  read: (hash: Sha256) => Uint8Array | Promise<Uint8Array>,
): Promise<SubmitResult> {
  const missing = await port.missingBlobs(transaction.blobs ?? [])
  for (const hash of missing) {
    // oxlint-disable-next-line no-await-in-loop -- release each asset before loading the next
    await port.writeBlob(hash, await read(hash))
  }
  return port.submit(transaction)
}

function memoryBlobs() {
  const blobs = new Map<Sha256, Uint8Array>()
  return {
    async read(hash: Sha256) {
      return blobs.get(hash)
    },
    async write(hash: Sha256, bytes: Uint8Array) {
      blobs.set(hash, bytes)
    },
  }
}

/** Persists synchronised project history and assets. */
export type SyncStorage = {
  initial: Log
  blobs: ReturnType<typeof memoryBlobs>
  persist(entry: Committed, files: ContentFiles, changed: readonly string[]): Promise<void>
  watch(refresh: () => Promise<void>): () => void
  readChanges(files: ContentFiles): Promise<ContentFiles>
}

/**
 * A single project's queue. Storage acknowledges a commit before listeners or subsequent reads can see it.
 * @param kinds - Project content definitions.
 * @param storage - Persistent backing store.
 * @param now - Clock for commit timestamps.
 */
export function syncSession(kinds: ProjectKinds, storage?: SyncStorage, now?: () => string): SyncPort {
  const history = [...(storage?.initial.history ?? [])]
  const floor = history.at(-1)?.revision ?? 0
  const head: { files: ContentFiles; revision: number } = {
    files: storage?.initial.files ?? new Map(),
    revision: floor,
  }
  const blobs = storage?.blobs ?? memoryBlobs()
  const listeners = new Set<(event: SyncEvent) => void>()
  let closed = false
  let interrupted = false
  let queue = Promise.resolve()
  function run<Result>(work: () => Result | Promise<Result>): Promise<Result> {
    if (closed) return Promise.reject(Error('Sync port is closed'))
    const result = queue.then(() => {
      if (interrupted) throw Error('Reopen the project to recover the interrupted write')
      return work()
    })
    queue = result.then(
      () => {},
      () => {},
    )
    return result
  }
  function emit(event: SyncEvent) {
    for (const listener of listeners) listener(structuredClone(event))
  }
  const since = (base: number) => history.filter((entry) => entry.revision > base)
  async function missing(hashes: readonly Sha256[]) {
    const absent: Sha256[] = []
    for (const hash of new Set(hashes)) if (!(await blobs.read(hash))) absent.push(hash)
    return absent
  }
  async function commit(transaction: Transaction, external = false): Promise<SubmitResult> {
    const prior = history.find((entry) => entry.transaction.id === transaction.id)
    if (prior) return { ok: true, revision: prior.revision }
    const refused = (conflicts: readonly Conflict[]): SubmitResult =>
      structuredClone({ ok: false, revision: head.revision, conflicts, newer: since(transaction.base) })
    const applied = applyTransaction(head.files, transaction, kinds)
    if (!applied.ok) return refused(applied.conflicts)
    const known = new Set(assetHashes(head.files))
    const required = [...(transaction.blobs ?? []), ...assetHashes(applied.files).filter((hash) => !known.has(hash))]
    const absent = await missing(required)
    if (absent.length)
      return refused(
        absent.map((hash) => ({
          index: 0,
          reason: 'missing-blob',
          file: transaction.ops[0]?.file ?? '',
          path: [],
          expected: hash,
        })),
      )
    const revision = head.revision + 1
    const entry = { revision, time: now?.() ?? String(revision), transaction: { ...transaction, ops: applied.ops } }
    try {
      await storage?.persist(entry, applied.files, external ? [] : applied.changed)
    } catch (error) {
      interrupted = true
      throw error
    }
    head.files = applied.files
    head.revision = revision
    history.push(entry)
    emit({ type: 'committed', committed: entry })
    return { ok: true, revision }
  }
  async function refresh() {
    if (!storage) return
    const ops = diffFiles(head.files, await storage.readChanges(head.files))
    if (ops.length) {
      let id = 'files-' + (head.revision + 1)
      while (history.some((entry) => entry.transaction.id === id)) id += '-'
      const result = await commit(
        {
          id,
          base: head.revision,
          author: 'files',
          label: 'Files changed',
          ops,
        },
        true,
      )
      if (!result.ok) throw Error('Cannot import file edit: ' + result.conflicts[0]?.reason)
    }
  }
  const unwatch = storage?.watch(() => run(refresh))
  return {
    open: (_project, base) =>
      run(async () => {
        await refresh()
        emit({ type: 'connection', state: 'open' })
        return structuredClone({
          ...head,
          ...(base !== undefined && { since: base < floor ? ('tooOld' as const) : since(base) }),
        })
      }),
    submit(transaction) {
      const copy = structuredClone(transaction)
      return run(async () => {
        await refresh()
        return commit(copy)
      })
    },
    reconcile(request) {
      const copy = structuredClone(request)
      return run(async () => {
        await refresh()
        return reconcile(copy, kinds, () => head, missing, commit)
      })
    },
    subscribe(listener) {
      if (!closed) listeners.add(listener)
      return () => listeners.delete(listener)
    },
    history: ({ from, to }) =>
      run(() => structuredClone(history.filter((entry) => entry.revision >= from && entry.revision <= to))),
    missingBlobs: (hashes) => run(() => missing(hashes)),
    readBlob: (hash) =>
      run(async () => {
        const bytes = await blobs.read(hash)
        if (!bytes || assetDigest(bytes) !== hash) throw Error('Missing blob ' + hash)
        return new Uint8Array(bytes)
      }),
    writeBlob(hash, bytes) {
      const copy = new Uint8Array(bytes)
      return run(async () => {
        if (assetDigest(copy) !== hash) throw Error('SHA-256 does not match ' + hash)
        if (!(await blobs.read(hash))) await blobs.write(hash, copy)
      })
    },
    ...(!storage && {
      present(data) {
        if (!closed) emit({ type: 'presence', people: [{ id: 'local', name: 'Local', data }] })
      },
    }),
    async close() {
      if (closed) return queue
      closed = true
      unwatch?.()
      await queue
      emit({ type: 'connection', state: 'closed' })
      listeners.clear()
    },
  }
}

/**
 * A reference project uses revision time unless its caller supplies a clock.
 * @param kinds - Project content definitions.
 * @param now - Clock for commit timestamps.
 */
export function memorySync(kinds: ProjectKinds = new Map(), now?: () => string): SyncPort {
  return syncSession(kinds, undefined, now)
}
