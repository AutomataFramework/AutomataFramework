import { z } from 'zod'
import { applyOp, pathAfter } from './apply.ts'
import { valueAt } from './place.ts'
import type { AtomicOp, ContentFiles } from './types.ts'
import { fail, ok, type Result } from '../lib/result.ts'
import { fieldActionSchema, type ContentPath, type FieldAction } from '../fields/field.ts'

const buttonSchema = fieldActionSchema.safeExtend({ on: z.string().min(1).optional() })

/**
 * Later writes see earlier ones, including changes to item ids.
 * @param files - Current editable files.
 * @param file - File containing the field.
 * @param path - Field location.
 * @param action - Inspector action to perform.
 */
export function fieldActionOps(
  files: ContentFiles,
  file: string,
  path: ContentPath,
  action: FieldAction,
): Result<readonly AtomicOp[]> {
  const parsed = buttonSchema.safeParse(action)
  if (!parsed.success)
    return fail(
      parsed.error.issues.map(({ path: issuePath, message }) => ({
        file,
        line: 1,
        message: 'Invalid button ' + (issuePath.join('.') || 'action') + ': ' + message,
        fix: 'Give an id, a label and either a "tool" name or a nonempty "set" with a path for each change.',
      })),
    )
  if (action.tool) return ok([])
  const ops: AtomicOp[] = []
  let parent: ContentPath
  if ('on' in action) parent = path.at(-2) === 'components' && path.at(-1) === action.on ? path : []
  else parent = path.slice(0, -1)
  let current = files
  for (const change of action.set!) {
    const target = [...parent, ...change.path]
    const from = valueAt(current.get(file), target)
    const applied = applyOp(current, {
      op: 'set',
      file,
      path: target,
      ...(from !== undefined && { from }),
      ...(change.to !== undefined && { to: change.to }),
    })
    if (!applied.ok)
      return fail([
        {
          file,
          line: 1,
          message:
            'Button "' +
            action.id +
            '" cannot set ' +
            JSON.stringify(target) +
            ': ' +
            applied.conflicts[0]!.reason +
            '.',
          fix: 'Check the file key and give a path relative to the object holding the field.',
        },
      ])
    const [write] = applied.ops
    if (write?.op === 'set' && write.path.length === parent.length + 1 && write.path.at(-1) === 'id')
      parent = pathAfter(write.path, write.to)!.slice(0, -1)
    current = applied.files
    ops.push(...applied.ops)
  }
  return ok(ops)
}
