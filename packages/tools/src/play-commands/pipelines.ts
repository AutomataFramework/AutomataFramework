import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { coreKinds, newUid, writeContent, type Manifest, type ResourceUID } from '@automataframework/core'
import { fail, ok } from '../lib/result.ts'

const path = coreKinds.pipelines.path
const problem = (message: string, fix: string) => fail([{ file: path, line: 1, message, fix }])

/** Register the new file last, so a failed write never leaves a dangling reference in automata.json. */
export function savePipelines(cwd: string, entries: unknown) {
  if (!entries) return problem('This stage did not report its pipelines.', 'Build a game with module2D() first.')
  const folder = join(cwd, 'public')
  const list = join(folder, 'automata.json')
  const manifest = JSON.parse(readFileSync(list, 'utf8')) as Manifest
  const file = join(folder, path)
  const row = manifest.content.find((item) => item.kind === 'pipelines')
  if (row && row.path !== path)
    return problem('The game lists pipelines at another path.', `Move that file and its listing to ${path}.`)
  const id = row?.id ?? 'pipelines'
  if (manifest.content.some((item) => item !== row && (item.id === id || item.path === path)))
    return problem('Another file uses this name.', 'Give that file its own id and path.')
  const previous = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined
  if (previous && (previous.kind !== 'pipelines' || previous.id !== id))
    return problem('A different file is already here.', 'Move it before saving pipelines.')
  const taken = new Set<ResourceUID>()
  for (const item of [manifest, ...manifest.content, ...manifest.assets]) if (item.uid) taken.add(item.uid)
  const uid = row?.uid ?? previous?.uid ?? newUid(taken, 'pipelines', id)
  const data = coreKinds.pipelines.schema.parse({ format: 1, id, uid, kind: 'pipelines', entries })
  if (row) row.uid = uid
  else manifest.content.push({ id, uid, kind: 'pipelines', path })
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, writeContent(coreKinds.pipelines, data))
  writeFileSync(list, writeContent(coreKinds.manifest, manifest))
  return ok(path)
}
