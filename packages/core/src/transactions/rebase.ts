import { instanceEdit } from '../edits/instance.ts'
import { applyOp, neighbourOf } from '../edits/apply.ts'
import { isId, isItem, isNumbers, itemsOf, sameJson, valueAt } from '../edits/place.ts'
import type { AtomicOp, Committed, Conflict, ContentFiles, Refused, Transaction } from '../edits/types.ts'
import type { ContentPath } from '../fields/field.ts'
import { type Json, isObject } from '../lib/json.ts'
import { applyTransaction, invertTransaction } from './apply.ts'
import type { ProjectKinds } from './check.ts'

/** Whether `found` has the form of `room`: an empty object, an empty list or a list of zeros that waits to be filled. */
function isRoomFor(room: Json | undefined, found: Json | undefined): boolean {
  if (!Array.isArray(room)) return isObject(room) && Object.keys(room).length === 0 && isObject(found)
  if (room.length === 0) return Array.isArray(found)
  return room.every((cell) => cell === 0) && isNumbers(found) && found.length === room.length
}

const samePath = (left: ContentPath, right: ContentPath) => sameJson(left as Json, right as Json)
/** Whether somebody gave the file, or an item on the way to the target, another name. Then it is not gone. */
function isRenamed(op: AtomicOp, others: readonly AtomicOp[]): boolean {
  const path = 'path' in op ? op.path : []
  return others.some((other) => {
    if (other.file !== op.file) return false
    if (other.op === 'renameFile') return true
    const item = other.op === 'set' && other.path.at(-1) === 'id' ? other.path.slice(0, -1) : []
    return isId(item.at(-1)) && samePath(item, path.slice(0, item.length))
  })
}

/** Whether `files` already say what the op would make them say, so there is nothing left to do. */
function isDone(files: ContentFiles, op: AtomicOp, others: readonly AtomicOp[]): boolean {
  const value = files.get(op.file)
  switch (op.op) {
    case 'set': {
      const found = valueAt(value, op.path)
      if (op.from === undefined && found !== undefined && isRoomFor(op.to, found)) return true
      // The undo of room that somebody else has filled since.
      if (op.to === undefined && found !== undefined && !sameJson(found, op.from)) return isRoomFor(op.from, found)
      return sameJson(found, op.to) && !(found === undefined && isRenamed(op, others))
    }
    case 'insert':
      return isItem(op.value) && sameJson(valueAt(value, [...op.path, { id: op.value.id }]), op.value)
    case 'remove':
      return valueAt(value, op.path) === undefined && !isRenamed(op, others)
    case 'move': {
      const items = itemsOf(valueAt(value, op.path))
      return !!items?.some(({ id }) => id === op.id) && neighbourOf(items, op.id) === op.to
    }
    case 'setCells':
      return op.cells.length === 0
    case 'createFile':
      return sameJson(value, op.value)
    case 'deleteFile':
      return value === undefined && !isRenamed(op, others)
    case 'renameFile':
      return (
        value === undefined &&
        files.has(op.to) &&
        !others.some(
          (other) =>
            (other.op === 'createFile' && other.file === op.to) ||
            (other.op === 'renameFile' && other.to === op.to && other.file !== op.file),
        )
      )
  }
}

/** The op as it has to be for `files`. Where the real change hits something, it is left as it is, and applying it says so. */
function fitted(files: ContentFiles, op: AtomicOp, others: readonly AtomicOp[]): AtomicOp {
  if (op.op === 'set') return instanceEdit(files.get(op.file) ?? null, op)
  if (op.op === 'setCells') {
    const found = valueAt(files.get(op.file), op.path)
    if (!isNumbers(found)) return op
    const numbers = [...found]
    const cells = op.cells.filter(({ index, from, to }) => {
      if (numbers[index] === to && from !== to) return false
      if (numbers[index] === from) numbers[index] = to
      return true
    })
    return { ...op, cells }
  }
  if (op.op !== 'move') return op
  // Another item before it is no change to this item, unless somebody moved this one too.
  const items = itemsOf(valueAt(files.get(op.file), op.path))
  const moved = others.some(
    (other) => other.op === 'move' && other.file === op.file && other.id === op.id && samePath(other.path, op.path),
  )
  return moved || !items ? op : { ...op, from: neighbourOf(items, op.id) }
}

/** The same op with the item at the end of its list, when the item that it should follow is gone. */
function atTheEnd(files: ContentFiles, op: AtomicOp): AtomicOp | undefined {
  if (op.op !== 'insert' && op.op !== 'move') return undefined
  const after = op.op === 'insert' ? op.after : op.to
  const items = itemsOf(valueAt(files.get(op.file), op.path))?.filter(({ id }) => op.op === 'insert' || id !== op.id)
  if (!items || after === null || items.some(({ id }) => id === after)) return undefined
  const last = items.at(-1)?.id ?? null
  return op.op === 'insert' ? { ...op, after: last } : { ...op, to: last }
}

/** Puts ops on top of `files`, one after another. What is done already is left out. Nothing is overwritten unseen. */
function settle(files: ContentFiles, ops: readonly AtomicOp[], others: readonly AtomicOp[], undo = false) {
  let settled = files
  const kept: AtomicOp[] = []
  const conflicts: Conflict[] = []
  let atEnd = 0
  for (const [index, given] of ops.entries()) {
    let op = fitted(settled, given, others)
    if (isDone(settled, op, others)) continue
    const end = undo ? atTheEnd(settled, op) : undefined
    if (end) {
      op = end
      atEnd += 1
    }
    const applied = applyOp(settled, op)
    if (applied.ok) {
      settled = applied.files
      kept.push(...applied.ops)
    } else for (const conflict of applied.conflicts) conflicts.push({ ...conflict, index })
  }
  return { files: settled, ops: kept, conflicts, atEnd }
}

/**
 * Moves local work on top of newer remote work. `files` is the state after all of `remote`, which is only read to say
 * who changed what. A transaction with a conflict is left out whole. The caller gives the others their new `base`.
 * @param local - Pending local edits.
 * @param remote - New remote edits.
 * @param files - Files at the common starting point.
 */
export function rebase(
  local: readonly Transaction[],
  remote: readonly Transaction[],
  files: ContentFiles,
): { rebased: readonly Transaction[]; conflicts: readonly { transaction: string; conflict: Conflict }[] } {
  const others = remote.flatMap(({ ops }) => ops)
  const rebased: Transaction[] = []
  const conflicts: { transaction: string; conflict: Conflict }[] = []
  let settled = files
  for (const transaction of local) {
    const next = settle(settled, transaction.ops, others)
    if (next.conflicts.length)
      conflicts.push(...next.conflicts.map((conflict) => ({ transaction: transaction.id, conflict })))
    else {
      settled = next.files
      rebased.push({ ...transaction, ops: next.ops })
    }
  }
  return { rebased, conflicts }
}

/**
 * Undoes a whole group, newest first, on top of the current files. A later edit to the same place is a conflict. An
 * item whose old neighbour is gone comes back at the end of its list, and the label of the transaction says so.
 * @param history - Committed transactions.
 * @param group - Group to undo.
 * @param files - Current project files.
 * @param kinds - Project content definitions.
 */
export function revertGroup(
  history: readonly Committed[],
  group: string,
  files: ContentFiles,
  kinds: ProjectKinds,
): { ok: true; transaction: Transaction } | Refused {
  const first = history.findIndex(({ transaction }) => transaction.group?.id === group)
  if (first < 0) throw new Error(`The log has no transaction of the group "${group}".`)
  const later = history.slice(first).map(({ transaction }) => transaction)
  const mine = later.filter((transaction) => transaction.group?.id === group).toReversed()
  const others = later.filter((transaction) => transaction.group?.id !== group).flatMap(({ ops }) => ops)
  const base = history.at(-1)!.revision
  const id = `revert-${group}-${base}`
  const undone = settle(
    files,
    mine.flatMap((transaction) => invertTransaction(transaction, id, base).ops),
    others,
    true,
  )
  if (undone.conflicts.length) return { ok: false, conflicts: undone.conflicts }
  const { author, group: { label } = { label: group } } = mine[0]!
  const moved = undone.atEnd ? ` (items put at the end of their list: ${undone.atEnd})` : ''
  const transaction = { id, base, author, label: `Undo: ${label}${moved}`, ops: undone.ops }
  const applied = applyTransaction(files, transaction, kinds)
  return applied.ok ? { ok: true, transaction: { ...transaction, ops: applied.ops } } : applied
}
