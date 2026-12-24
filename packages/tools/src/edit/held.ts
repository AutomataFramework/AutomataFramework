import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Conflict,
  type ContentFiles,
  type HeldBatch,
  type Log,
  applyOp,
  commitTransaction,
  heldBatchSchema,
  invertOp,
  parseJson,
  rebase,
} from '@automataframework/core'
import type { Project } from '../export/read-project.ts'

const folderOf = (cwd: string) => join(cwd, '.automata', 'held')
const pathOf = (cwd: string, id: string) => join(folderOf(cwd), `${id}.json`)

/** The held work with this id. Nothing when there is none, or when its file cannot be read. */
export function readHeld(cwd: string, id: string): HeldBatch | undefined {
  if (!existsSync(pathOf(cwd, id))) return undefined
  const read = parseJson(readFileSync(pathOf(cwd, id), 'utf8'))
  const batch = read.ok ? heldBatchSchema.safeParse(read.value).data : undefined
  return batch?.id === id ? batch : undefined
}

export const isHeld = (cwd: string, id: string): boolean => existsSync(pathOf(cwd, id))

/** All held work, the oldest first. */
export function listHeld(cwd: string): HeldBatch[] {
  if (!existsSync(folderOf(cwd))) return []
  return readdirSync(folderOf(cwd))
    .flatMap((name) => (name.endsWith('.json') ? (readHeld(cwd, name.slice(0, -'.json'.length)) ?? []) : []))
    .toSorted((a, b) => (a.made < b.made ? -1 : 1))
}

export function writeHeld(cwd: string, batch: HeldBatch): void {
  mkdirSync(folderOf(cwd), { recursive: true })
  writeFileSync(pathOf(cwd, batch.id), JSON.stringify(batch, null, 2) + '\n')
}

/** Held work is in no file of the game yet, so to revert it is to forget it. */
export const revertHeld = (cwd: string, id: string): void => rmSync(pathOf(cwd, id))

/** Whether the files have all of the batch already, because an accept stopped before it could remove the held file. */
function isIn(files: ContentFiles, { transactions }: HeldBatch): boolean {
  let state = files
  for (const op of transactions.flatMap(({ ops }) => ops).toReversed()) {
    const undone = applyOp(state, invertOp(op))
    if (!undone.ok) return false
    state = undone.files
  }
  return true
}

/**
 * Submits the held transactions in order, on top of the files as they are now. All of them go in, or none. The history
 * is what `revertGroup` needs to undo the group.
 */
export function acceptHeld(
  { files, kinds }: Project,
  batch: HeldBatch,
  time: string,
): { ok: true; log: Log } | { ok: false; conflicts: readonly Conflict[] } {
  let log: Log = { files, history: [] }
  if (isIn(files, batch)) return { ok: true, log }
  const { rebased, conflicts } = rebase(batch.transactions, [], files)
  if (conflicts.length) return { ok: false, conflicts: conflicts.map(({ conflict }) => conflict) }
  for (const transaction of rebased) {
    const committed = commitTransaction(log, transaction, kinds, time)
    if (!committed.ok) return committed
    log = committed.log
  }
  return { ok: true, log }
}
