import {
  projectKinds,
  syncSession,
  type Committed,
  type ContentFiles,
  type Sha256,
  type SyncPort,
} from '@automataframework/core'
import { scoreGoal } from 'external-extension'

export function scoreArchive() {
  const history: Committed[] = []
  const blobs = new Map<Sha256, Uint8Array>()
  let files: ContentFiles = new Map()
  return (): SyncPort =>
    syncSession(projectKinds({ scoreGoal }), {
      initial: { files, history },
      blobs: {
        async read(hash) {
          return blobs.get(hash)
        },
        async write(hash, bytes) {
          blobs.set(hash, bytes)
        },
      },
      async persist(entry, next) {
        history.push(entry)
        files = next
      },
      async readChanges() {
        return files
      },
      watch: () => () => {},
    })
}
