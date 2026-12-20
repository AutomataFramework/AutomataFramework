import type { FileIssue } from '../../lib/file-issues.ts'
export function iconIssues(field: string, rows: readonly { icon: string }[], images: ReadonlySet<string>): FileIssue[] {
  const problems: FileIssue[] = []
  for (const [index, { icon }] of rows.entries()) {
    if (!images.has(icon))
      problems.push({
        path: [field, index, 'icon'],
        message: `names an unknown image "${icon}"`,
        fix: 'Set "icon" to an image id in automata.json.',
      })
  }
  return problems
}
