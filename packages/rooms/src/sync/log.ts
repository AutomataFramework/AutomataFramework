import {
  applyTransaction,
  assetHashes,
  reconcile,
  rebase,
  type Committed,
  type Conflict,
  type ProjectKinds,
  type Sha256,
  type SubmitResult,
  type SyncPort,
  type SyncSnapshot,
  type Transaction,
} from '@automataframework/core'
import type { BlobStore, LogStorage } from './storage.ts'

/** Exposes project snapshots, history and transaction submission. */
export type AuthoritativeLog = Pick<SyncPort, 'submit' | 'history' | 'reconcile'> & {
  open(since?: number): SyncSnapshot
}

/** Adds subscriptions and resumable submissions to the authoritative log. */
export type LiveLog = AuthoritativeLog & {
  subscribe(listener: (entry: Committed) => void): () => void
  resume(transaction: Transaction): Promise<SubmitResult>
}

const tooLarge = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length > 1_000_000

export async function missing(blobs: BlobStore, hashes: readonly Sha256[]) {
  const unique = [...new Set(hashes)]
  const present = await Promise.all(unique.map((hash) => blobs.has(hash)))
  return unique.filter((_, index) => !present[index])
}

/**
 * Creates a shared edit log backed by transactional storage.
 * @param storage - Backing log storage.
 * @param blobs - Asset blob storage.
 * @param kinds - Project content definitions.
 * @param now - Clock for commit timestamps.
 */
export function authoritativeLog(
  storage: LogStorage,
  blobs: BlobStore,
  kinds: ProjectKinds,
  now?: () => string,
): LiveLog {
  const listeners = new Set<(entry: Committed) => void>()
  let queue = Promise.resolve()
  function enqueue<Result>(work: () => Promise<Result>) {
    const result = queue.then(work)
    queue = result.then(
      () => {},
      () => {},
    )
    return result
  }
  function open(since?: number): SyncSnapshot {
    return storage.transaction((rows) => {
      const revision = rows.head()
      const files = structuredClone(new Map(rows.files()))
      if (since === undefined) return { revision, files }
      const entries = rows.entries(since + 1, revision)
      return { revision, files, since: since < revision && entries[0]?.revision !== since + 1 ? 'tooOld' : entries }
    })
  }
  async function commit(transaction: Transaction): Promise<SubmitResult> {
    const checked = new Set(transaction.blobs)
    const absent = await missing(blobs, [...checked])
    function attempt(): SubmitResult | { ok: true; revision: number; entry: Committed } | { check: Sha256[] } {
      return storage.transaction((rows) => {
        const prior = rows.committed(transaction.id)
        if (prior !== undefined) return { ok: true, revision: prior }
        const head = rows.head()
        const refuse = (conflicts: readonly Conflict[]): SubmitResult => ({
          ok: false,
          revision: head,
          conflicts,
          newer: rows.entries(transaction.base + 1, head),
        })
        const files = new Map(rows.files())
        const applied = applyTransaction(files, transaction, kinds)
        if (!applied.ok) return refuse(applied.conflicts)
        const stored = { ...transaction, ops: applied.ops }
        const oversized = applied.changed.find((file) => applied.files.has(file) && tooLarge(applied.files.get(file)))
        if (oversized !== undefined || tooLarge(stored))
          return refuse([
            { index: 0, reason: 'too-large', file: oversized ?? transaction.ops[0]?.file ?? '', path: [] },
          ])
        const existing = new Set(assetHashes(files))
        const check = assetHashes(applied.files).filter((hash) => !existing.has(hash) && !checked.has(hash))
        if (check.length) return { check }
        if (absent.length)
          return refuse(
            absent.map((expected) => ({
              index: 0,
              reason: 'missing-blob',
              file: transaction.ops[0]?.file ?? '',
              path: [],
              expected,
            })),
          )
        const revision = head + 1
        const entry = { revision, transaction: stored, time: now?.() ?? String(revision) }
        rows.append(entry)
        for (const file of applied.changed) rows.writeFile(file, applied.files.get(file))
        return { ok: true, revision, entry }
      })
    }
    let result = attempt()
    while ('check' in result) {
      for (const hash of result.check) checked.add(hash)
      // oxlint-disable-next-line no-await-in-loop -- discover undeclared manifest assets before retrying the atomic write
      absent.push(...(await missing(blobs, result.check)))
      result = attempt()
    }
    if ('entry' in result) {
      for (const listener of listeners) listener(structuredClone(result.entry))
      return { ok: true, revision: result.revision }
    }
    return result
  }
  return {
    open,
    subscribe(listener: (entry: Committed) => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    resume(transaction) {
      const copy = structuredClone(transaction)
      return enqueue(async (): Promise<SubmitResult> => {
        const prior = storage.transaction((rows) => rows.committed(copy.id))
        if (prior !== undefined) return { ok: true, revision: prior }
        const { files, revision, since } = open(copy.base)
        const newer = since === 'tooOld' ? [] : (since ?? [])
        const { rebased, conflicts } = rebase(
          [copy],
          newer.map((entry) => entry.transaction),
          files,
        )
        const next = rebased[0]
        if (!next) return { ok: false, revision, conflicts: conflicts.map((item) => item.conflict), newer }
        return commit({ ...next, base: revision })
      })
    },
    submit(transaction) {
      const copy = structuredClone(transaction)
      return enqueue(() => commit(copy))
    },
    reconcile(request) {
      const copy = structuredClone(request)
      return enqueue(() => reconcile(copy, kinds, open, (hashes) => missing(blobs, hashes), commit))
    },
    async history({ from, to }) {
      return storage.transaction((rows) => rows.entries(from, to))
    },
  }
}
