import { z } from 'zod'
import { readdir, readFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'

const optionalUid = z.string().optional()
const content = z.object({ uid: optionalUid })
const manifestSchema = z.object({
  assets: z.array(z.object({ uid: optionalUid, sha256: z.string().optional() })).optional(),
})

async function json<Value>(path: string, schema: z.ZodType<Value>) {
  try {
    return schema.safeParse(JSON.parse(await readFile(path, 'utf8'))).data
  } catch {
    return undefined
  }
}

/** Look on demand so a move needs neither a watcher event nor a manifest edit. */
export async function findFile(folder: string, uid: string) {
  // Resolve core only on a live request. Vite bundles this plugin's config before core is built.
  const core = '@automataframework/core'
  const { assetDigest }: typeof import('@automataframework/core') = await import(core)
  const manifest = await json(join(folder, 'automata.json'), manifestSchema)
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
      if (!data || assetDigest(data) !== digest) continue
      // oxlint-disable-next-line no-await-in-loop -- scan one file at a time
    } else if (!key.endsWith('.json') || (await json(path, content))?.uid !== uid) continue
    if (found) return undefined
    found = key
  }
  return found
}
