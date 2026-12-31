import { fileUid, type Path, type Problem } from '@automataframework/core'

export function uidProblems(file: string, value: unknown, lineOf: (path: Path) => number): Problem[] {
  const problems: Problem[] = []
  function inspect(entry: unknown, path: Path) {
    if (!entry || typeof entry !== 'object' || !('uid' in entry) || fileUid.safeParse(entry.uid).success) return
    const id = 'id' in entry && typeof entry.id === 'string' ? ` "${entry.id}"` : ''
    const source = 'path' in entry && typeof entry.path === 'string' ? ` (${entry.path})` : ''
    problems.push({
      file,
      line: lineOf([...path, 'uid']),
      message: `Invalid uid for ${path.join('.') || file}${id}${source}.`,
      fix: 'Restore the original uid:// value with its 13 letters and digits.',
    })
  }
  inspect(value, [])
  if (file === 'automata.json' && value && typeof value === 'object') {
    for (const name of ['content', 'assets']) {
      const rows = (value as Record<string, unknown>)[name]
      if (Array.isArray(rows)) rows.forEach((row, index) => inspect(row, [name, index]))
    }
  }
  return problems
}
