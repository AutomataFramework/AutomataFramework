import { issuesToProblems } from '../lib/issues-to-problems.ts'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  type AtomicOp,
  type Conflict,
  type ContentFiles,
  type ContentPath,
  type HeldBatch,
  type Problem,
  type Result,
  type Transaction,
  applyTransaction,
  invertTransaction,
  opsSchema,
  testStateKind,
} from '@automataframework/core'
import { z } from 'zod'
import { gate } from '../export/check.ts'
import type { Io } from '../lib/command-types.ts'
import { fail, ok } from '../lib/result.ts'
import { type Project, diskPath, readProject } from '../export/read-project.ts'
import { unreadFile, writeProject } from './folder.ts'
import { acceptHeld, isHeld, listHeld, readHeld, revertHeld, writeHeld } from './held.ts'

const example = '[{ "op": "set", "file": "content/yard.json", "path": ["speed"], "from": 1, "to": 2 }]'
const problem = (file: string, message: string, fix: string): Problem => ({ file, line: 1, message, fix })

const nameOf = (path: ContentPath) =>
  path.length ? `"${path.map((step) => (typeof step === 'object' ? step.id : step)).join('.')}"` : 'The file'
const show = (value: unknown) => (value === undefined ? 'not there' : JSON.stringify(value).slice(0, 80))
const again = 'Read the file again, and make the edit from what it says now.'

/** A conflict in the words of every other mistake. */
function problemsOf({ reason, file, path, expected, found, problems }: Conflict): Problem[] {
  const say = (message: string, fix = again) => [problem(diskPath(file), message, fix)]
  const name = nameOf(path)
  switch (reason) {
    case 'invalid-result':
      if (!problems?.length) return say(`${name} cannot be changed that way.`, 'Give each item of a list its own id.')
      return problems.map((one) => problem(diskPath(one.file), one.message, one.fix))
    case 'stale-value':
      return say(`${name} is ${show(found)}, and the edit expects ${show(expected)}.`)
    case 'missing-target':
      return say(`${name} is not there.`)
    case 'missing-neighbour':
      return say(`${name} has no item ${show(expected)} to put this one after.`)
    case 'duplicate-id':
      return say(`${name} is there already.`, 'Use another id.')
    case 'missing-file':
      return say('The file is not there, or it has a mistake.', 'Run `automata check` to see what is wrong with it.')
    case 'file-exists':
      return say(`${show(found)} is there already.`, 'Use another name. Capitals make no difference.')
    case 'too-large':
      return say('The edit takes more than 1 MB.', 'Split it into smaller edits.')
    case 'missing-blob':
      return say('A file that the edit needs is not stored yet.', 'Store it first.')
  }
}

function readOps(cwd: string, text: string): Result<AtomicOp[]> {
  const inline = text.trim().startsWith('[')
  let json: unknown
  try {
    json = JSON.parse(inline ? text : readFileSync(join(cwd, text), 'utf8'))
  } catch {
    const message = inline ? 'The ops are not plain JSON.' : `I could not read the ops in ${text}.`
    return fail([problem(inline ? '' : text, message, `Write them like ${example}.`)])
  }
  const ops = opsSchema.safeParse(json)
  if (ops.success) return ok(ops.data as AtomicOp[])
  const { file, line, path } = issuesToProblems(inline ? '' : text, ops.error.issues.slice(0, 1), () => 1)[0]!
  const at = path.join('.')
  return fail([
    { file, line, message: `The ops are not right${at && ` at "${at}"`}.`, fix: `Write them like ${example}.` },
  ])
}

/** Refuses an edit that would write over a file which the game does not use, or cannot read. */
function overwrites(cwd: string, before: ContentFiles, after: ContentFiles): Result<never> | undefined {
  const key = unreadFile(cwd, before, after)
  const fix = 'List it in automata.json and correct its mistakes, or use another name.'
  return key === undefined
    ? undefined
    : fail([problem(diskPath(key), 'A file is there already, and the game does not use it.', fix)])
}

/** Applies a transaction, or says in plain words why not. */
export function tried(cwd: string, { files, kinds }: Project, transaction: Transaction) {
  const applied = applyTransaction(files, transaction, kinds)
  if (!applied.ok) return fail(applied.conflicts.flatMap(problemsOf))
  return overwrites(cwd, files, applied.files) ?? ok(applied)
}

/** Keeps the edit with the other held work of its group. It is checked on top of that work. */
function hold(cwd: string, project: Project, transaction: Transaction, io: Io) {
  const id = transaction.group!.id
  const batch = readHeld(cwd, id)
  if (!batch && isHeld(cwd, id))
    return fail([problem(`.automata/held/${id}.json`, 'This held edit cannot be read.', 'Use another group.')])
  const made = new Date().toISOString()
  const { label, author } = transaction
  const held = batch ?? { format: 1, id, label, author, made, transactions: [] }
  const before = acceptHeld(project, held, made)
  if (!before.ok) return fail(before.conflicts.flatMap(problemsOf))
  const applied = tried(cwd, { ...project, files: before.log.files }, transaction)
  if (!applied.ok) return applied
  const group = { id, label: held.label }
  writeHeld(cwd, { ...held, transactions: [...held.transactions, { ...transaction, group, ops: applied.value.ops }] })
  io.say(`Held as ${id}. Run \`automata edit --accept ${id}\` to make the change, or --revert to forget it.`)
  return ok({ held: id, changed: applied.value.changed })
}

/** Writes what changed, and gives back the ops that undo it. */
export function finish(cwd: string, project: Project, after: ContentFiles, done: readonly Transaction[], io: Io) {
  const changed = writeProject(cwd, project, after)
  if (!changed.length) io.say('Nothing had to change.')
  for (const key of changed) io.say(`Changed ${diskPath(key)}.`)
  return ok({ changed, undo: done.toReversed().flatMap((one) => invertTransaction(one, one.id, 0).ops) })
}

function accept(cwd: string, project: Project, batch: HeldBatch, io: Io) {
  const accepted = acceptHeld(project, batch, new Date().toISOString())
  if (!accepted.ok) return fail(accepted.conflicts.flatMap(problemsOf))
  const { files, history } = accepted.log
  const refused = overwrites(cwd, project.files, files)
  if (refused) return refused
  const done = finish(
    cwd,
    project,
    files,
    history.map(({ transaction }) => transaction),
    io,
  )
  // Last, so an accept that stops half-way can run again.
  revertHeld(cwd, batch.id)
  return done
}

function list(cwd: string, io: Io) {
  const held = listHeld(cwd).map(({ id, label, author, made, transactions }) => {
    return { id, label, author, made, edits: transactions.length }
  })
  if (!held.length) io.say(`No edit is held. Make one with --ops '${example}'.`)
  for (const { id, label, edits } of held) io.say(`${id}: ${label} (${edits})`)
  return ok({ held })
}

const batchName = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'use small letters, numbers and dashes')
const input = z.object({
  ops: z.string().optional().describe('The edit as a JSON list of ops, or a file in the game holding it.'),
  label: z.string().min(1).default('Edit the content').describe('What the edit does, in a few words.'),
  author: z.string().min(1).default('automata edit').describe('Who makes the edit.'),
  group: batchName.optional().describe('A name for the request. Held edits with one name are accepted together.'),
  hold: z.boolean().optional().describe('Keep the edit in .automata/held until somebody accepts it.'),
  accept: batchName.optional().describe('Make the held edits with this name.'),
  revert: batchName.optional().describe('Forget the held edits with this name.'),
})

export async function projectForEdit(cwd: string) {
  return readProject(cwd, { ...(await gate(cwd)).kinds, testState: testStateKind })
}

export const edit = {
  summary: 'Change content files by naming each edit, now or after somebody accepts it.',
  input,
  async run(given: z.output<typeof input>, io: Io): Promise<Result<unknown>> {
    const { cwd } = io
    const { ops: text, label, author, group } = given
    const wanted = given.accept ?? given.revert
    if ([text, given.accept, given.revert].filter((one) => one !== undefined).length > 1)
      return fail([problem('', 'Use only one of --ops, --accept and --revert.', 'Run them one after another.')])
    if (wanted !== undefined) {
      const batch = readHeld(cwd, wanted)
      if (!batch)
        return fail([problem('', `No held edit called "${wanted}" can be read.`, 'Run `automata edit` to see them.')])
      if (given.accept) return accept(cwd, await projectForEdit(cwd), batch, io)
      revertHeld(cwd, wanted)
      io.say(`Forgot ${wanted}. No file of the game changed.`)
      return ok({ changed: [] })
    }
    if (text === undefined) return list(cwd, io)
    const ops = readOps(cwd, text)
    if (!ops.ok) return ops
    const project = await projectForEdit(cwd)
    const id = randomUUID()
    const transaction: Transaction = { id, base: 0, author, label, ops: ops.value }
    if (given.hold) return hold(cwd, project, { ...transaction, group: { id: group ?? id, label } }, io)
    const applied = tried(cwd, project, transaction)
    if (!applied.ok) return applied
    return finish(cwd, project, applied.value.files, [{ ...transaction, ops: applied.value.ops }], io)
  },
}
