import { hash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'

async function json(path: string) {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as { uid?: string; assets?: { uid?: string; sha256?: string }[] }
  } catch {
    return undefined
  }
}

/** Look on demand so a move needs neither a watcher event nor a manifest edit. */
export async function findFile(folder: string, uid: string) {
  const manifest = await json(join(folder, 'automata.json'))
  const digest = manifest?.assets?.find((file) => file.uid === uid)?.sha256
  let found: string | undefined
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    const key = relative(folder, path).split(sep).join('/')
    if (key.startsWith('built/') || key === 'automata.json') continue
    if (digest) {
      // oxlint-disable-next-line no-await-in-loop -- keep only one asset in memory
      const data = await readFile(path).catch(() => undefined)
      if (!data || hash('sha256', data) !== digest) continue
      // oxlint-disable-next-line no-await-in-loop -- scan one file at a time
    } else if (!key.endsWith('.json') || (await json(path))?.uid !== uid) continue
    if (found) return undefined
    found = key
  }
  return found
}
