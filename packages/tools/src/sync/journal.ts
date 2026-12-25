import {
  type Committed,
  type ContentFiles,
  type Json,
  type ProjectKinds,
  assetDigest,
  contentKey,
  kindOf,
  writeContent,
} from '@automataframework/core'
import { checkPath, type FolderFiles } from './files.ts'

const root = '.automata/journal'
const log = '.automata/history'
const encode = new TextEncoder()
const decode = new TextDecoder()
type Change = { key: string; before: string | null; after: string | null }
type Journal = { entry: Committed; changes: Change[] }

function checkKey(key: string) {
  if (!contentKey(key).ok || key.startsWith('.') || !key.endsWith('.json')) throw Error('Invalid content key')
  return checkPath(key)
}

async function readIfPresent(folder: FolderFiles, path: string) {
  try {
    return await folder.read(path)
  } catch (error) {
    const parent = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : ''
    if ((await folder.list(parent)).some((entry) => entry.path === path)) throw error
    return undefined
  }
}

// oxlint-disable no-await-in-loop -- recovery and commit must stop at the first failed folder operation
export async function historyOf(folder: FolderFiles): Promise<Committed[]> {
  const history: Committed[] = []
  for (const { path } of await folder.list(log)) {
    if (/^\.automata\/history\/\d+\.json$/.test(path)) history.push(JSON.parse(decode.decode(await folder.read(path))))
  }
  return history.toSorted((left, right) => left.revision - right.revision)
}

export function journal(
  folder: FolderFiles,
  kinds: ProjectKinds,
  pathOf: (key: string) => string,
  digests: Map<string, string>,
) {
  const save = (path: string, value: unknown) => folder.writeWhole(path, encode.encode(JSON.stringify(value)))
  async function clear(directory: string) {
    const marker = directory + '/commit.json'
    const entries = await folder.list(directory)
    if (entries.some(({ path }) => path === marker)) await folder.remove(marker)
    for (const { path } of entries) if (path !== marker) await folder.remove(path)
  }
  async function replay(directory: string, { entry, changes }: Journal) {
    if (!Number.isSafeInteger(entry.revision) || entry.revision < 1) throw Error('Invalid journal revision')
    const overwritten = new Map<string, Json | undefined>()
    for (const { key, before, after } of changes) {
      const path = pathOf(checkKey(key))
      const bytes = await readIfPresent(folder, path)
      const current = bytes ? assetDigest(bytes) : null
      if (current !== after) {
        const staged = after === null ? undefined : await folder.read(directory + '/files/' + key)
        if (staged && assetDigest(staged) !== after) throw Error('Damaged journal file ' + key)
        if (current !== before) overwritten.set(key, staged ? JSON.parse(decode.decode(staged)) : undefined)
        else if (staged) await folder.writeWhole(path, staged)
        else await folder.remove(path)
      }
      if (after === null) digests.delete(key)
      else digests.set(key, after)
    }
    await save(log + '/' + entry.revision + '.json', entry)
    return overwritten
  }

  async function recover() {
    const directories = new Set((await folder.list(root)).map(({ path }) => path.split('/').slice(0, 3).join('/')))
    const pending = new Map<string, Json | undefined>()
    const deferred: string[] = []
    const history = directories.size ? await historyOf(folder) : []
    for (const directory of directories) {
      const bytes = await readIfPresent(folder, directory + '/commit.json')
      if (bytes) {
        const redo: Journal = JSON.parse(decode.decode(bytes))
        const conflicts = await replay(directory, redo)
        if (conflicts.size && !history.some((row) => row.revision > redo.entry.revision)) {
          for (const [file, value] of conflicts) pending.set(file, value)
          deferred.push(directory)
          continue
        }
      }
      await clear(directory)
    }
    return {
      pending,
      async finish() {
        for (const directory of deferred) await clear(directory)
      },
    }
  }

  async function persist(entry: Committed, files: ContentFiles, changed: readonly string[]) {
    const id = entry.transaction.id
    const safe = /^[a-z0-9_-]{1,120}$/i.test(id) ? id : assetDigest(encode.encode(id))
    const directory = root + '/' + safe
    const changes: Change[] = []
    for (const key of changed) {
      const path = pathOf(checkKey(key))
      const before = digests.get(key) ?? null
      const bytes = await readIfPresent(folder, path)
      if ((bytes ? assetDigest(bytes) : null) !== before) throw Error('File changed during edit: ' + key)
      const value = files.get(key)
      let after = null
      if (value !== undefined) {
        const kind = kindOf(key, value, kinds)!
        const staged = encode.encode(writeContent(kind, value))
        await folder.writeWhole(directory + '/files/' + key, staged)
        after = assetDigest(staged)
      }
      changes.push({ key, before, after })
    }
    const record = { entry, changes }
    await save(directory + '/commit.json', record)
    await replay(directory, record)
    await clear(directory)
  }
  return { recover, persist }
}
