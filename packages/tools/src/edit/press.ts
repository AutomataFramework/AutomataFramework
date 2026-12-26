import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import {
  contentStep,
  fieldActionOps,
  fieldActionSchema,
  fieldActionsAt,
  kindOf,
  type FieldAction,
  type Result,
} from '@automataframework/core'
import { configuration } from '../extensions/configuration.ts'
import { gate } from '../export/check.ts'
import { readProject } from '../export/read-project.ts'
import type { Io } from '../lib/command-types.ts'
import { fail, ok } from '../lib/result.ts'
import { finish, tried } from './edit.ts'

const steps = z.array(contentStep)
const input = z.object({
  key: z.string().describe('Content file key.'),
  path: z.union([steps, z.string()]).describe('A JSON path array, [] for the file, or a field name.'),
  action: z.string().describe('Button id.'),
})

async function run(given: z.output<typeof input>, io: Io): Promise<Result<unknown>> {
  const { key, action } = given
  const problem = (message: string, fix: string) => fail([{ file: key, line: 1, message, fix }])
  const raw = given.path
  let path
  try {
    path = steps.parse(typeof raw === 'string' ? (raw.trim().startsWith('[') ? JSON.parse(raw) : [raw]) : raw)
  } catch {
    return problem('Invalid field path.', 'Give a JSON array such as ["speed"] or [] for the file.')
  }
  const config = await configuration(io.cwd)
  const project = readProject(io.cwd, (await gate(io.cwd, undefined, config)).kinds)
  const value = project.files.get(key)
  const kind = value !== undefined && kindOf(key, value, project.kinds)
  if (!kind || value === undefined)
    return problem('Unknown content file.', 'Give a registered file key without public/.')
  const fields = fieldActionsAt(kind.schema, value, path)
  if (!fields) return problem('Unknown field path.', 'Use a field of ' + kind.name + ' or [] for the file.')
  if (!Array.isArray(fields) || fields.some((field) => !fieldActionSchema.safeParse(field).success))
    return problem('Invalid field button.', 'Give an id, label and exactly one of "tool" or "set".')
  const component = path.at(-2) === 'components' ? path.at(-1) : undefined
  const buttons: FieldAction[] = [
    ...fields,
    ...[...config.on.values()].flatMap(
      (entry) => entry.inspectorActions?.filter(({ on }) => on === (component ?? kind.name)) ?? [],
    ),
  ]
  const matches = buttons.filter(({ id }) => id === action)
  if (matches.length !== 1)
    return problem(
      matches.length ? 'Ambiguous button "' + action + '".' : 'Unknown button "' + action + '".',
      'Use a unique action id declared for this path in the schema or extension.json.',
    )
  const button = matches[0]!
  if (button.tool) {
    const command = io.command?.(button.tool)
    if (!command)
      return problem(
        'Unknown or recursive command "' + button.tool + '".',
        'Set "tool" to another command from automata --help.',
      )
    return command({ ...button.params, key, path })
  }
  const planned = fieldActionOps(project.files, key, path, button)
  if (!planned.ok) return planned
  const transaction = { id: randomUUID(), base: 0, label: button.label, author: 'automata press', ops: planned.value }
  const applied = tried(io.cwd, project, transaction)
  if (!applied.ok) return applied
  const { files, ops } = applied.value
  const result = finish(io.cwd, project, files, [{ ...transaction, ops }], io)
  return result.ok ? ok({ ...result.value, ops }) : result
}

export const press = { summary: 'Press an inspector button on a content field.', input, run }
