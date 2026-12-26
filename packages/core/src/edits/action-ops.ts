import { applyOp } from './apply.ts'
import { valueAt } from './place.ts'
import type { AtomicOp, ContentFiles } from './types.ts'
import { fail, ok, type Result } from '../lib/result.ts'
import type { ContentPath, FieldAction } from '../fields/field.ts'

/** Later writes see earlier ones, including changes to item ids. */
export function fieldActionOps(
  files: ContentFiles,
  file: string,
  path: ContentPath,
  action: FieldAction,
): Result<readonly AtomicOp[]> {
  const ops: AtomicOp[] = []
  const parent = 'on' in action && path.at(-2) === 'components' && path.at(-1) === action.on ? path : path.slice(0, -1)
  let current = files
  for (const change of action.set ?? []) {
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
    current = applied.files
    ops.push(...applied.ops)
  }
  return ok(ops)
}
