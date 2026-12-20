import type { ZodType } from 'zod'

export type FileIssue = { path: (string | number)[]; message: string; fix: string }

export function fileIssues(schema: ZodType, file: unknown): FileIssue[] {
  const result = schema.safeParse(file)
  if (result.success) return []
  return result.error.issues.map((issue) => ({
    path: issue.path.filter((part) => typeof part !== 'symbol'),
    message: issue.message,
    fix: issue.code === 'custom' ? String(issue.params?.['fix']) : 'Use the required value for this field.',
  }))
}

export function requireValid(issues: FileIssue[]): void {
  const first = issues[0]
  if (first) throw new Error(`"${first.path.join('.')}" ${first.message}. ${first.fix}`)
}
