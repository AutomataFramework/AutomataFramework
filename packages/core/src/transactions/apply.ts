import { canonicalize } from '../content/canonical.ts'
import { applyOp, invertOp } from '../edits/apply.ts'
import { diffFiles } from '../edits/diff.ts'
import { sameJson, valueAt } from '../edits/place.ts'
import type { Applied, AtomicOp, Committed, Conflict, ContentFiles, Refused, Transaction } from '../edits/types.ts'
import { type Json, isObject } from '../lib/json.ts'
import { type ProjectKinds, kindOf, problemsIn } from './check.ts'

/** A transaction is stored for ever, so one that takes more bytes of JSON than this is refused. */
const mostBytes = 1_000_000

const namesFile = (op: AtomicOp, file: string) => op.file === file || (op.op === 'renameFile' && op.to === file)

/** The same value with its keys in the order that `like` has them. */
function inOrderOf(like: Json | undefined, value: Json): Json {
  if (Array.isArray(value) && Array.isArray(like)) return value.map((item, index) => inOrderOf(like[index], item))
  if (!isObject(value) || !isObject(like)) return value
  const keys = new Set([...Object.keys(like), ...Object.keys(value)])
  return Object.fromEntries(
    [...keys].flatMap((key) =>
      Object.hasOwn(value, key) ? [[key, inOrderOf(like[key] as Json, value[key] as Json)]] : [],
    ),
  )
}

/**
 * The op with what it adds in the one form of the file. Another order of keys says nothing, so the op stays what it is
 * and `diffFiles` does not have to find it again.
 */
function inOneForm(op: AtomicOp, after: ContentFiles): AtomicOp {
  const value = after.get(op.file)
  if (op.op === 'createFile') return { ...op, value: inOrderOf(value, op.value) }
  const back = invertOp(op)
  const written = 'path' in back ? valueAt(value, back.path) : undefined
  if (op.op === 'insert') return { ...op, value: inOrderOf(written, op.value) }
  return op.op === 'set' && op.to !== undefined ? { ...op, to: inOrderOf(written, op.to) } : op
}

/**
 * Applies every op or none. The result is brought to its one form and checked once, at the end: a door and the wall
 * that it cuts are two ops, and the state between them is wrong. `files` must be in that form already.
 * @param files - Starting content files.
 * @param transaction - Edits to apply atomically.
 * @param kinds - Project content definitions.
 */
export function applyTransaction(files: ContentFiles, transaction: Transaction, kinds: ProjectKinds): Applied {
  const { ops } = transaction
  if (new TextEncoder().encode(JSON.stringify(transaction)).length > mostBytes)
    return { ok: false, conflicts: [{ index: 0, reason: 'too-large', file: ops[0]?.file ?? '', path: [] }] }
  let edited = files
  const done: AtomicOp[] = []
  for (const [index, op] of ops.entries()) {
    const applied = applyOp(edited, op)
    if (!applied.ok) return { ok: false, conflicts: applied.conflicts.map((conflict) => ({ ...conflict, index })) }
    edited = applied.files
    done.push(...applied.ops)
  }
  const after = new Map(edited)
  const conflicts: Conflict[] = []
  let rewritten = false
  for (const [file, value] of edited) {
    if (value === files.get(file)) continue
    const kind = kindOf(file, value, kinds)
    const written = kind ? canonicalize(kind, value) : value
    const problems = problemsIn(file, written, kind)
    const index = ops.findLastIndex((op) => namesFile(op, file))
    if (problems.length) conflicts.push({ index, reason: 'invalid-result', file, path: problems[0]!.path, problems })
    rewritten ||= !sameJson(value, written, Object.is)
    after.set(file, written)
  }
  if (conflicts.length) return { ok: false, conflicts }
  const changed = [...new Set([...files.keys(), ...after.keys()])]
    .filter((file) => !files.has(file) || !after.has(file) || !sameJson(files.get(file), after.get(file)))
    .toSorted()
  return {
    ok: true,
    files: after,
    changed,
    ops: rewritten ? diffFiles(files, after) : done.map((op) => inOneForm(op, after)),
  }
}

/**
 * Undoes the last change first. It is work of its own, so it is in no group.
 * @param transaction - Transaction to undo.
 * @param id - ID for the inverse.
 * @param base - Revision to apply the inverse to.
 */
export function invertTransaction(transaction: Transaction, id: string, base: number): Transaction {
  const { author, label, ops } = transaction
  return { id, base, author, label: `Undo: ${label}`, ops: ops.toReversed().map(invertOp) }
}

/** What a project's files are now, and every transaction that made them so. */
export type Log = { readonly files: ContentFiles; readonly history: readonly Committed[] }

/**
 * Applies a transaction and stores what it really did. The log knows each id, so sending one twice changes nothing.
 * @param log - Project history to update.
 * @param transaction - Proposed edits.
 * @param kinds - Project content definitions.
 * @param time - Commit timestamp.
 */
export function commitTransaction(
  log: Log,
  transaction: Transaction,
  kinds: ProjectKinds,
  time: string,
): { ok: true; log: Log } | Refused {
  const { files, history } = log
  if (history.some((committed) => committed.transaction.id === transaction.id)) return { ok: true, log }
  const applied = applyTransaction(files, transaction, kinds)
  if (!applied.ok) return applied
  const revision = (history.at(-1)?.revision ?? transaction.base) + 1
  const committed = { revision, time, transaction: { ...transaction, ops: applied.ops } }
  return { ok: true, log: { files: applied.files, history: [...history, committed] } }
}
