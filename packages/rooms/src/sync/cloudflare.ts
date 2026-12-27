import type { Json } from '@automataframework/core'
import { verified, type BlobStore, type LogStorage } from './storage.ts'

type Bucket = {
  head(key: string): Promise<unknown>
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>
  put(key: string, value: Uint8Array, options: { onlyIf: { etagDoesNotMatch: string } }): Promise<unknown>
}

/**
 * Adapts an R2 bucket to the blob store interface.
 * @param bucket - Bucket holding asset data.
 */
export function r2BlobStore(bucket: Bucket): BlobStore {
  return {
    async has(hash) {
      return !!(await bucket.head('blobs/' + hash))
    },
    async read(hash) {
      const object = await bucket.get('blobs/' + hash)
      return object ? verified(hash, new Uint8Array(await object.arrayBuffer())) : undefined
    },
    async write(hash, bytes) {
      await bucket.put('blobs/' + hash, verified(hash, bytes), { onlyIf: { etagDoesNotMatch: '*' } })
    },
  }
}

type DurableStorage = {
  transactionSync<Result>(run: () => Result): Result
  sql: { exec(query: string, ...values: (string | number)[]): Iterable<Record<string, unknown>> }
}

/**
 * Adapts durable storage to the project log interface.
 * @param storage - Transactional storage backing the log.
 */
export function durableLogStorage(storage: DurableStorage): LogStorage & { compact(): void } {
  const sql = (query: string, ...values: (string | number)[]) => [...storage.sql.exec(query, ...values)]
  storage.transactionSync(() => {
    sql('CREATE TABLE IF NOT EXISTS edits (revision INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, entry TEXT)')
    sql('CREATE TABLE IF NOT EXISTS files (path TEXT PRIMARY KEY, value TEXT NOT NULL)')
    sql('CREATE TABLE IF NOT EXISTS base (path TEXT PRIMARY KEY, value TEXT NOT NULL)')
  })
  return {
    compact() {
      storage.transactionSync(() => {
        sql('DELETE FROM base')
        sql('INSERT INTO base SELECT path, value FROM files')
        sql('UPDATE edits SET entry = NULL WHERE entry IS NOT NULL')
      })
    },
    transaction(run) {
      return storage.transactionSync(() =>
        run({
          head: () => Number(sql('SELECT COALESCE(MAX(revision), 0) AS head FROM edits')[0]!.head),
          committed(id) {
            return sql('SELECT revision FROM edits WHERE id = ?', id)[0]?.revision as number | undefined
          },
          append(entry) {
            sql('INSERT INTO edits VALUES (?, ?, ?)', entry.revision, entry.transaction.id, JSON.stringify(entry))
          },
          entries(from, to) {
            return sql(
              'SELECT entry FROM edits WHERE revision BETWEEN ? AND ? AND entry IS NOT NULL ORDER BY revision',
              from,
              to,
            ).map((row) => JSON.parse(String(row.entry)))
          },
          file(path) {
            const row = sql('SELECT value FROM files WHERE path = ?', path)[0]
            return row && JSON.parse(String(row.value))
          },
          files() {
            return sql('SELECT path, value FROM files').map(
              (row) => [String(row.path), JSON.parse(String(row.value)) as Json] as const,
            )
          },
          writeFile(path, value) {
            if (value === undefined) sql('DELETE FROM files WHERE path = ?', path)
            else sql('INSERT OR REPLACE INTO files VALUES (?, ?)', path, JSON.stringify(value))
          },
        }),
      )
    },
  }
}
