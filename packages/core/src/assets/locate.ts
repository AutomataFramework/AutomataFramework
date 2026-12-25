import type { ResourceUID } from '../fields/uid.ts'
import { assetDigest } from './digest.ts'

type Find = (uid: ResourceUID) => Promise<string | undefined>
type Identity = { id: string; uid: ResourceUID | undefined; sha256: string | undefined }

function matches(path: string, bytes: Uint8Array, handle: Identity) {
  if (handle.sha256) return assetDigest(bytes) === handle.sha256
  if (!path.endsWith('.json')) return true
  const text = new TextDecoder().decode(bytes)
  // A dev server may answer a missing file with its HTML entry point.
  if (!text.trim() || text.trimStart().startsWith('<')) return false
  const file = JSON.parse(text) as { uid?: string } | null
  return file?.uid === undefined || file.uid === handle.uid
}

export function developmentReader(read: (path: string, signal: AbortSignal) => Promise<Uint8Array>) {
  let find = (globalThis as { __automataLocate?: Find })['__automataLocate']
  return {
    locate(lookup: Find) {
      find = lookup
    },
    async read(path: string, signal: AbortSignal, handle: Identity) {
      const lookup = find
      async function checked(key: string) {
        const bytes = await read(key, signal)
        signal.throwIfAborted()
        if ((handle.sha256 || (lookup && handle.uid)) && !matches(path, bytes, handle)) {
          if (handle.sha256) throw Error('SHA-256 does not match ' + handle.id)
          throw Error('Asset does not match ' + handle.uid + ' at ' + key)
        }
        return bytes
      }
      let key: string
      try {
        return await checked(path)
      } catch (error) {
        signal.throwIfAborted()
        if (!lookup || !handle.uid || error instanceof SyntaxError) throw error
        const found = await lookup(handle.uid)
        signal.throwIfAborted()
        if (!found || found === path) throw error
        key = found
      }
      const moved = await checked(key)
      console.warn('Asset moved from ' + path + ' to ' + key + '. Run automata check --write.')
      return moved
    },
  }
}
