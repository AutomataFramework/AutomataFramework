import type { core } from 'zod'
import { type Result, fail, ok } from '../lib/result.ts'
import { isObject } from '../lib/json.ts'
import type { PlacedProblem } from '../kinds/extensions.ts'
import { type Shape, placedProblems } from '../kinds/say.ts'
import { stepForward } from '../world/versions.ts'
import type { ContentKind } from '../kinds/kind.ts'

/**
 * The one way data becomes a kind's value: an older format is read forward in memory, a newer one is refused, then the
 * shape is checked. A kind can import files that predate the envelope. Code may also omit `format` when there
 * is an upgrade from format 1. `file` names the file that the data comes from.
 * @param kind - Content definition to apply.
 * @param data - Unvalidated file data.
 * @param given - File and source locations for diagnostics.
 */
export function readContent<Value>(
  kind: ContentKind<Value>,
  data: unknown,
  given: { file?: string; shape?: Shape | undefined } = {},
): Result<Value, PlacedProblem> {
  const { name, format: newest, upgrades = {}, schema } = kind
  const { file = `"${name}"`, shape } = given
  const where = { file, kind: name, shape, explain: (issue: core.$ZodIssue) => kind.explain?.(issue, data) }
  if (kind.fromLegacy) data = kind.fromLegacy(data)
  let value = data
  if (isObject(data)) {
    const from = data.format ?? (upgrades[1] && given.file === undefined ? 1 : undefined)
    if (typeof from === 'number' && Number.isSafeInteger(from) && from > 0) {
      if (from > newest)
        return fail([
          {
            file,
            path: ['format'],
            message: `${file} has format ${from}. This version reads format ${newest}.`,
            fix: 'Update the Framework to open it.',
          },
        ])
      const forward = stepForward(data, from, newest, upgrades)
      if (forward.stuckAt !== undefined)
        return fail(
          placedProblems([{ code: 'invalid_value', path: ['format'], values: [newest], message: '', input: from }], {
            ...where,
            value: data,
          }),
        )
      value = forward.file
    }
  }
  const checked = schema.safeParse(value, { reportInput: true })
  return checked.success ? ok(checked.data) : fail(placedProblems(checked.error.issues, { ...where, value }))
}

/**
 * `readContent` for a value written in code. The first problem is thrown, in the words a check of a file would use.
 * @param kind - Expected content definition.
 * @param data - Unvalidated file data.
 */
export function contentValue<Value>(kind: ContentKind<Value>, data: unknown): Value {
  const read = readContent(kind, data)
  if (read.ok) return read.value
  const { message, fix } = read.problems[0]!
  throw new Error(fix ? `${message} ${fix}` : message)
}
