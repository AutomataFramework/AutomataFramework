import { loadedProblems } from '../references/loaded.ts'
import { canonicalize } from '../content/canonical.ts'
import { type Loaded, checkFile, loadedOrThrow, publish } from '../content/load-game-content.ts'
import { readContent } from '../content-set/read.ts'
import { swapContent } from '../content-set/snapshot.ts'
import type { Applied, ContentFiles, Transaction } from '../edits/types.ts'
import { loadedManifest, manifestKind } from '../kinds/manifest.ts'
import type { Json } from '../lib/json.ts'
import type { SimulationHost } from '../world/host.ts'
import { applyTransaction } from './apply.ts'
import { type ProjectKinds, kindOf, projectKinds } from './check.ts'

/** The files that a running game has read, in their one form. */
export function filesOf({ written, current }: Loaded, kinds: ProjectKinds): ContentFiles {
  const files = new Map([['automata.json', canonicalize(manifestKind, written)]])
  for (const { id, path } of written.content) {
    if (!Object.hasOwn(current.files, id)) continue // It belongs to an episode that is not read yet.
    const value = current.files[id] as Json
    const kind = kindOf(path, value, kinds)
    files.set(path, kind ? canonicalize(kind, value) : value)
  }
  return files
}

function refused(file: string, found: readonly { file: string; message: string; fix: string }[]): Applied {
  const problems = found.map((one) => ({ file: one.file, path: [], message: one.message, fix: one.fix }))
  return { ok: false, conflicts: [{ index: 0, reason: 'invalid-result', file, path: [], problems }] }
}

/**
 * Applies a transaction to the content of a running game. It is checked as `loadGame` checks a file, and nothing
 * changes when it is refused. `takeReloaded` then names the changed files, as after `replaceContent`.
 */
export function editContent(own: SimulationHost, transaction: Transaction): Applied {
  const loaded = loadedOrThrow(own)
  const kinds = projectKinds(loaded.kinds)
  const applied = applyTransaction(filesOf(loaded, kinds), transaction, kinds)
  if (!applied.ok) return applied
  const read = readContent(manifestKind, applied.files.get('automata.json'), { file: 'automata.json' })
  if (!read.ok) return refused('automata.json', read.problems)
  const manifest = loadedManifest(read.value)
  const files: Record<string, unknown> = {}
  for (const entry of manifest.content) {
    const { id, path } = entry
    const value = applied.files.get(path)
    const old = loaded.manifest.content.find((one) => one.id === id)
    const wasRead = Object.hasOwn(loaded.current.files, id)
    if (value === undefined) {
      if (old && !wasRead) continue
      const fix = `Put ${path} in the game's folder, or take it out of automata.json.`
      return refused(path, [{ file: 'automata.json', message: `${path} is not there.`, fix }])
    }
    if (wasRead && old?.path === path && !applied.changed.includes(path)) files[id] = loaded.current.files[id]
    else {
      const checked = checkFile(JSON.stringify(value), entry, loaded.kinds, loaded.links)
      if (!checked.ok) return refused(path, checked.problems)
      files[id] = checked.value
    }
  }
  const broken = loadedProblems(manifest, files, loaded.kinds, loaded.locations, loaded.links)
  if (broken.length) return refused(broken[0]!.file, broken)
  Object.assign(loaded, { manifest, written: read.value })
  for (const id of publish(loaded, files)) loaded.reloaded.add(id)
  return applied
}

/** Gives back what puts the content of now in its place again, for a replay that edits it on the way. */
export function keepContent(own: SimulationHost): () => void {
  const loaded = loadedOrThrow(own)
  const { manifest, written, current } = loaded
  return () => {
    Object.assign(loaded, { manifest, written })
    swapContent(loaded, current)
    loaded.reloaded.clear()
  }
}
