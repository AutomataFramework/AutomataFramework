import { diffFiles } from '../edits/diff.ts'
import type { Conflict, ContentFiles, Sha256, Transaction } from '../edits/types.ts'
import { hashJson } from '../lib/hash-json.ts'
import { referenceGraph, rows } from '../references/graph.ts'
import type { ProjectKinds } from '../transactions/check.ts'
import type { ReconcileRequest, ReconcileResult, SubmitResult, SyncMark, SyncPort } from './types.ts'

/**
 * Hash all canonical file values by key, independently of folder enumeration order.
 * @param files - Files to fingerprint.
 */
export function syncHash(files: ContentFiles): string {
  return hashJson(Object.fromEntries(files))
}

function components(before: ContentFiles, after: ContentFiles, kinds: ProjectKinds, changed: Set<string>) {
  const groups = new Map([...changed].map((file) => [file, new Set([file])]))
  function join(file: string, target: string) {
    const left = groups.get(file)
    const right = groups.get(target)
    if (!left || !right || left === right) return
    for (const key of right) {
      left.add(key)
      groups.set(key, left)
    }
  }
  const targets = (files: ContentFiles) => {
    const { nodes, edges } = referenceGraph(files, kinds)
    return { edges, byId: new Map(nodes.map((node) => [node.kind + '/' + node.id, node.file])) }
  }
  const old = targets(before)
  const next = targets(after)
  for (const [current, other] of [
    [old, next],
    [next, old],
  ] as const) {
    for (const { kind, id, file, within } of current.edges) {
      const key = within ? within.kind + '/' + within.id : kind + '/' + id
      const target = current.byId.get(key)
      if (target && target !== other.byId.get(key)) join(file, target)
    }
    for (const [key, file] of current.byId) {
      const moved = other.byId.get(key)
      if (moved) join(file, moved)
    }
  }
  const listed = new Map(rows(before).map(({ row }) => [row.path, row.id]))
  for (const { row } of rows(after)) {
    if (listed.get(row.path) !== row.id) join('automata.json', row.path)
    listed.delete(row.path)
  }
  for (const file of listed.keys()) join('automata.json', file)
  return [...new Set(groups.values())].map((group) => [...group].toSorted())
}

function comparison(request: ReconcileRequest, head: ContentFiles) {
  const { mark, baseFiles, openBaseFiles, resolutions } = request
  const base = new Map(baseFiles)
  const files = new Map(request.files)
  const wrong: string[] = []
  for (const { file, contentHash } of mark.open ?? []) {
    const value = openBaseFiles?.get(file)
    if (!openBaseFiles || hashJson(value) !== contentHash) wrong.push(file)
    else if (value === undefined) base.delete(file)
    else base.set(file, value)
  }
  const hashes = [syncHash(base), syncHash(request.files), resolutions ?? null]
  for (const [file, choice] of Object.entries(resolutions ?? {})) {
    const current = head.get(file)
    if (current === undefined) base.delete(file)
    else base.set(file, current)
    if (choice === 'log') {
      if (current === undefined) files.delete(file)
      else files.set(file, current)
    } else if (choice !== 'git') files.set(file, choice.merged)
  }
  return { base, files, wrong, hashes }
}

/**
 * Collects asset digests from a project.
 * @param files - Files to inspect.
 */
export function assetHashes(files: ContentFiles): Sha256[] {
  return rows(files, 'assets').flatMap(({ row }) => (row.sha256 ? [row.sha256 as Sha256] : []))
}

type Head = { files: ContentFiles; revision: number }

/**
 * Reconciles local edits with the current project revision.
 * @param request - Client revision and pending work.
 * @param kinds - Project content definitions.
 * @param head - Reads the current revision.
 * @param missing - Checks for missing blobs.
 * @param submit - Submits reconciled edits.
 */
export async function reconcile(
  request: ReconcileRequest,
  kinds: ProjectKinds,
  head: () => Head,
  missing: SyncPort['missingBlobs'],
  submit: (transaction: Transaction) => Promise<SubmitResult>,
): Promise<ReconcileResult> {
  const { mark, baseFiles } = request
  if (syncHash(baseFiles) !== mark.contentHash) return { ok: false, reason: 'wrong-base' }
  const { base, files, wrong, hashes } = comparison(request, head().files)
  if (wrong.length) return { ok: false, reason: 'wrong-base', files: wrong }
  const existing = new Set(assetHashes(base))
  const blobs = await missing(assetHashes(files).filter((hash) => !existing.has(hash)))
  if (blobs.length) return { ok: false, reason: 'missing-blobs', blobs }
  const ops = diffFiles(base, files)
  const parts = components(base, files, kinds, new Set(ops.map((op) => op.file)))
  const accepted: string[] = []
  const conflicts: { file: string; conflicts: readonly Conflict[] }[] = []
  const open: NonNullable<SyncMark['open']>[number][] = []
  for (const part of parts) {
    const transaction = {
      id: hashJson([...hashes, part]),
      base: mark.revision,
      author: 'git',
      label: request.commit ?? 'Git edits',
      ops: ops.filter((op) => part.includes(op.file)),
    }
    // oxlint-disable-next-line no-await-in-loop -- the next part must see the new revision
    const result = await submit(transaction)
    if (result.ok) accepted.push(...part)
    else
      for (const file of part) {
        const own = result.conflicts.filter((conflict) => conflict.file === file)
        conflicts.push({ file, conflicts: own.length ? own : result.conflicts })
        open.push(
          mark.open?.find((entry) => entry.file === file) ?? {
            file,
            commit: request.commit ?? '',
            contentHash: hashJson(baseFiles.get(file)),
          },
        )
      }
  }
  const latest = head()
  return {
    ok: true,
    accepted,
    conflicts,
    mark: {
      revision: latest.revision,
      contentHash: syncHash(latest.files),
      ...(open.length && { open }),
    },
  }
}
