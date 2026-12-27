import { assetDigest, type Committed, type Json, type Sha256 } from '@automataframework/core'

/** Reads and updates project records inside a transaction. */
export type LogRows = {
  head(): number
  committed(id: string): number | undefined
  append(entry: Committed): void
  entries(from: number, to: number): readonly Committed[]
  file(path: string): Json | undefined
  files(): Iterable<readonly [string, Json]>
  writeFile(path: string, value: Json | undefined): void
}

/** Runs atomic operations on project log records. */
export type LogStorage = {
  transaction<Result>(run: (rows: LogRows) => Result): Result
}

/** Stores and retrieves asset content by digest. */
export type BlobStore = {
  has(hash: Sha256): Promise<boolean>
  read(hash: Sha256): Promise<Uint8Array | undefined>
  write(hash: Sha256, bytes: Uint8Array): Promise<void>
}

export function verified(hash: Sha256, bytes: Uint8Array) {
  const copy = new Uint8Array(bytes)
  if (assetDigest(copy) !== hash) throw Error('SHA-256 does not match ' + hash)
  return copy
}

/** Creates an in-memory store for asset blobs. */
export function memoryBlobStore(): BlobStore {
  const data = new Map<Sha256, Uint8Array>()
  return {
    async has(hash) {
      return data.has(hash)
    },
    async read(hash) {
      return data.get(hash)?.slice()
    },
    async write(hash, bytes) {
      const copy = verified(hash, bytes)
      if (!data.has(hash)) data.set(hash, copy)
    },
  }
}

/** Creates in-memory storage for project log transactions. */
export function memoryLogStorage(): LogStorage & { compact(): void } {
  let files = new Map<string, Json>()
  const ids = new Map<string, number>()
  const history: Committed[] = []
  let head = 0
  return {
    compact() {
      files = structuredClone(files)
      history.length = 0
    },
    transaction(run) {
      const next = structuredClone(files)
      const pending: Committed[] = []
      const result = run({
        head: () => pending.at(-1)?.revision ?? head,
        committed: (id) => ids.get(id) ?? pending.find((entry) => entry.transaction.id === id)?.revision,
        append(entry) {
          pending.push(structuredClone(entry))
        },
        entries(from, to) {
          return structuredClone(
            [...history, ...pending].filter((entry) => entry.revision >= from && entry.revision <= to),
          )
        },
        file: (path) => next.get(path),
        files: () => next,
        writeFile(path, value) {
          if (value === undefined) next.delete(path)
          else next.set(path, structuredClone(value))
        },
      })
      for (const entry of pending) {
        ids.set(entry.transaction.id, entry.revision)
        history.push(entry)
        head = entry.revision
      }
      files = next
      return result
    },
  }
}
