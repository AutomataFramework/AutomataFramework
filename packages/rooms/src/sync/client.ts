import { type Json, type SubmitResult, type SyncEvent, type SyncPort, type Transaction } from '@automataframework/core'
import { missing, type LiveLog } from './log.ts'
import { verified, type BlobStore } from './storage.ts'

type Person = { id: string; name: string; data?: Json }
type Client = SyncPort & { disconnect(): void; present(data: Json): void }

/**
 * Coordinates connected sync clients and their presence.
 * @param log - Shared project log.
 * @param blobs - Storage for asset bytes.
 */
export function syncClients(log: LiveLog, blobs: BlobStore) {
  const online = new Map<(event: SyncEvent) => void, Person>()
  function presence() {
    const people = [...online.values()]
    for (const emit of online.keys()) emit({ type: 'presence', people })
  }

  return function connect(identity: { id: string; name: string }): Client {
    const listeners = new Set<(event: SyncEvent) => void>()
    const waiting: {
      transaction: Transaction
      resolve(result: SubmitResult): void
      reject(error: unknown): void
    }[] = []
    let closed = false
    let draining = false
    let unsubscribe: (() => void) | undefined
    function emit(event: SyncEvent) {
      for (const listener of listeners) listener(structuredClone(event))
    }
    function leave() {
      unsubscribe?.()
      unsubscribe = undefined
      if (online.delete(emit)) presence()
    }
    function requireOnline() {
      if (!online.has(emit)) throw Error('Sync port is offline')
    }
    async function drain() {
      if (draining) return
      draining = true
      while (online.has(emit) && waiting.length) {
        const item = waiting.shift()!
        try {
          // oxlint-disable-next-line no-await-in-loop -- the next edit depends on this acknowledgement
          item.resolve(await log.resume(item.transaction))
        } catch (error) {
          item.reject(error)
        }
      }
      draining = false
    }
    return {
      async open(_project, since) {
        if (closed) throw Error('Sync port is closed')
        const snapshot = log.open(since)
        if (!online.has(emit)) {
          online.set(emit, { ...identity })
          unsubscribe = log.subscribe((committed) => emit({ type: 'committed', committed }))
        }
        emit({ type: 'connection', state: 'open' })
        presence()
        void drain()
        return snapshot
      },
      disconnect() {
        if (!online.has(emit)) return
        leave()
        emit({ type: 'connection', state: 'retrying' })
      },
      submit(transaction) {
        if (closed) return Promise.reject(Error('Sync port is closed'))
        if (online.has(emit) && !draining) return log.submit(transaction)
        return new Promise((resolve, reject) =>
          waiting.push({ transaction: structuredClone(transaction), resolve, reject }),
        )
      },
      async history(range) {
        requireOnline()
        return log.history(range)
      },
      async reconcile(request) {
        requireOnline()
        return log.reconcile(request)
      },
      async missingBlobs(hashes) {
        requireOnline()
        return missing(blobs, hashes)
      },
      async readBlob(hash) {
        requireOnline()
        const bytes = await blobs.read(hash)
        if (!bytes) throw Error('Missing blob ' + hash)
        return verified(hash, bytes)
      },
      async writeBlob(hash, bytes) {
        requireOnline()
        const copy = verified(hash, bytes)
        if (!(await blobs.has(hash))) await blobs.write(hash, copy)
      },
      subscribe(listener) {
        if (!closed) listeners.add(listener)
        return () => listeners.delete(listener)
      },
      present(data) {
        const person = online.get(emit)
        if (!person) return
        person.data = structuredClone(data)
        presence()
      },
      async close() {
        if (closed) return
        closed = true
        leave()
        for (const item of waiting.splice(0)) item.reject(Error('Sync port is closed'))
        emit({ type: 'connection', state: 'closed' })
        listeners.clear()
      },
    }
  }
}
