export { extensionIndex } from '../extensions/index-source.ts'
export { extensionKind, type ExtensionManifest, type InspectorAction } from '../extensions/manifest.ts'
import {
  assetDigest,
  canonicalize,
  kindOf,
  parseJson,
  syncSession,
  type ContentFiles,
  type Json,
  type ProjectKinds,
  type Sha256,
  type SyncPort,
} from '@automataframework/core'
import { diskPath } from '../lib/disk-path.ts'
import type { FolderFiles } from './files.ts'
import { historyOf, journal } from './journal.ts'

export { packZip } from './zip.ts'
export { type FolderFiles, type FolderEntry, memoryFolder } from './files.ts'

function assets(folder: FolderFiles, prefix: string) {
  return {
    async read(hash: Sha256) {
      for (const { path } of await folder.list(prefix + 'assets')) {
        // oxlint-disable-next-line no-await-in-loop -- hold at most one asset in memory
        const bytes = await folder.read(path)
        if (assetDigest(bytes) === hash) return bytes
      }
      return undefined
    },
    write: (hash: Sha256, bytes: Uint8Array) => folder.writeWhole(prefix + 'assets/' + hash, bytes),
  }
}

/**
 * Opens a sync endpoint over a folder's content.
 * @param folder - Backing file operations.
 * @param kinds - Project content definitions.
 */
export async function folderSync(folder: FolderFiles, kinds: ProjectKinds): Promise<SyncPort> {
  const project = (await folder.list('public')).some((entry) => entry.path === 'public/automata.json')
  const pathOf = project ? diskPath : (key: string) => key
  const digests = new Map<string, string>()
  const { recover, persist } = journal(folder, kinds, pathOf, digests)
  const { pending, finish } = await recover()
  const cached = new Map<string, Json>()
  async function readChanges(previous: ContentFiles) {
    const files = new Map(previous)
    const seen = new Set<string>()
    const roots = project ? ['public', 'messages', 'extensions', 'tests/states'] : ['']
    const entries = await Promise.all(roots.map((root) => folder.list(root)))
    for (const { path } of entries.flat()) {
      if (path.startsWith('.') || !path.endsWith('.json') || path === 'automata.sync.json') continue
      const key = project ? path.replace(/^public\//, '') : path
      if (pathOf(key) !== path) continue
      seen.add(key)
      // oxlint-disable-next-line no-await-in-loop -- bound the bytes in flight on tablets
      const bytes = await folder.read(path)
      const digest = assetDigest(bytes)
      if (digest === digests.get(key) && cached.has(key)) {
        files.set(key, cached.get(key)!)
        continue
      }
      const read = parseJson(new TextDecoder().decode(bytes))
      if (!read.ok) continue
      const value = read.value as Json
      const kind = kindOf(key, value, kinds)
      if (!kind) continue
      const canonical = canonicalize(kind, value)
      cached.set(key, canonical)
      files.set(key, canonical)
      digests.set(key, digest)
    }
    for (const key of previous.keys()) {
      if (seen.has(key)) continue
      files.delete(key)
      cached.delete(key)
      digests.delete(key)
    }
    return files
  }
  const files = await readChanges(new Map())
  for (const [key, value] of pending) {
    digests.delete(key)
    if (value === undefined) files.delete(key)
    else files.set(key, value)
  }
  const port = syncSession(
    kinds,
    {
      initial: { files, history: await historyOf(folder) },
      blobs: assets(folder, project ? 'public/' : ''),
      readChanges,
      async persist(entry, next, changed) {
        await persist(entry, next, changed)
        for (const key of changed) {
          const value = next.get(key)
          if (value === undefined) cached.delete(key)
          else cached.set(key, value)
        }
      },
      watch(refresh) {
        return folder.watch((paths) => {
          if (paths.some((path) => !path.startsWith('.automata/') && path.endsWith('.json')))
            void refresh().catch(() => {})
        })
      },
    },
    () => new Date().toISOString(),
  )
  if (pending.size) {
    try {
      await port.open('recovery')
      await finish()
    } catch (error) {
      await port.close()
      throw error
    }
  }
  return port
}
