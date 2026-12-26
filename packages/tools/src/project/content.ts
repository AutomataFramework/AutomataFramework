import { z } from 'zod'
import { createContentOps, deleteContentOps, referenceGraph, projectView, type Json } from '@automataframework/core'
import { finish, tried } from '../edit/edit.ts'
import { gate } from '../export/check.ts'
import { readProject } from '../export/read-project.ts'
import { fail, ok } from '../lib/result.ts'
import type { Io } from '../lib/command-types.ts'
import { located } from './references.ts'

const target = z.object({
  kind: z.string().describe('The registered content kind.'),
  id: z.string().describe('The file id.'),
})
const creation = target.extend({
  values: z
    .union([z.string(), z.record(z.string(), z.json())])
    .optional()
    .describe('Fields as JSON.'),
})

async function change(action: 'create' | 'delete', { kind, id, values }: z.output<typeof creation>, io: Io) {
  const { cwd } = io
  const project = readProject(cwd, (await gate(cwd)).kinds)
  const definition = project.kinds.get(kind)
  if (!definition)
    return fail([
      {
        file: 'automata.json',
        line: 1,
        message: 'Unknown content kind "' + kind + '".',
        fix: 'Choose a registered kind.',
      },
    ])
  let fields: Json | undefined
  try {
    fields = typeof values === 'string' ? JSON.parse(values) : values
  } catch {
    return fail([{ file: '', line: 0, message: 'Invalid --values JSON.', fix: 'Pass a JSON object.' }])
  }
  const view = projectView(project.files, referenceGraph(project.files, project.kinds))
  const plan =
    action === 'create' ? createContentOps(view, definition, id, fields) : deleteContentOps(view, definition, id)
  if ('problems' in plan) return fail(plan.problems.map((problem) => located(cwd, problem)))
  const transaction = { id: action, label: action + ' ' + id, author: 'automata ' + action, base: 0, ops: plan.ops }
  const applied = tried(cwd, project, transaction)
  if (!applied.ok) return applied
  const { ops, files } = applied.value
  const result = finish(cwd, project, files, [{ ...transaction, ops }], io)
  return result.ok ? ok({ ...result.value, ops }) : result
}

export const create = {
  summary: 'Create a content file from its schema.',
  input: creation,
  run: (input: z.output<typeof creation>, io: Io) => change('create', input, io),
}
export const remove = {
  summary: 'Delete an unreferenced content file.',
  input: target,
  run: (input: z.output<typeof target>, io: Io) => change('delete', input, io),
}
