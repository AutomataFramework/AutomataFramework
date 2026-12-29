import type { core, ZodType } from 'zod'
import { type ContentKind, describeZodIssue, upgrade } from '@automataframework/core'

export type FileIssue = { path: (string | number)[]; message: string; fix: string }

const written = (issue: core.$ZodIssue) => issue.message

/** File schemas supply complete instructions, including units and punctuation. */
export const schemaWords = {
  invalid_type: written,
  invalid_value: written,
  invalid_union: written,
  invalid_key: written,
  too_small: written,
  too_big: written,
  unrecognized_keys: written,
}

/** The mistakes in a file. One written in code may have an older format. */
export function fileIssues(source: ZodType | ContentKind, file: unknown): FileIssue[] {
  const kind = 'safeParse' in source ? undefined : source
  const newest = kind && upgrade(kind.name, file, kind.upgrades)
  const schema = 'safeParse' in source ? source : source.schema
  const result = schema.safeParse(newest?.ok ? newest.value : file, { reportInput: true })
  if (result.success) return []
  return result.error.issues.map((issue) => {
    const [own] = [kind?.explain?.(issue, file)].flat()
    const fix = issue.code === 'custom' ? String(issue.params?.['fix']) : 'Use the required value for this field.'
    return {
      path: issue.path.filter((part) => typeof part !== 'symbol'),
      message: own?.message ?? describeZodIssue(issue, schemaWords),
      fix: own?.fix ?? fix,
    }
  })
}

export function requireValid(issues: FileIssue[]): void {
  const first = issues[0]
  if (first) throw new Error(`"${first.path.join('.')}" ${first.message}. ${first.fix}`)
}
