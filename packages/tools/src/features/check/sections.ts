import type { Problem } from '@automataframework/core'
import type { Loaded } from './words.ts'

type Row = { type?: unknown; id?: unknown; items?: unknown }

/** The line of a screen file that names this row's id, else its first line. */
const lineOf = (text: string, id: unknown): number => {
  const at = text.split('\n').findIndex((line) => typeof id === 'string' && line.includes(`"${id}"`))
  return at < 0 ? 1 : at + 1
}

/**
 * A screen's drop-downs (`"type": "section"`, step 8) as the shell draws them: each holds at least one row, and none
 * holds another drop-down. Each fault is named with its file and line.
 */
export function sectionProblems(files: Loaded[]): Problem[] {
  const problems: Problem[] = []
  for (const file of files.filter((one) => one.kind === 'screen')) {
    const items = (file.value as { items?: Row[] }).items ?? []
    for (const section of items.filter((row) => row.type === 'section')) {
      const rows = Array.isArray(section.items) ? (section.items as Row[]) : []
      const at = (row: Row): number => lineOf(file.text, row.id)
      if (rows.length === 0)
        problems.push({
          file: file.path,
          line: at(section),
          message: `The drop-down "${String(section.id)}" has no rows: a drop-down needs at least one row.`,
          fix: 'Put at least one row in its "items", or take the drop-down out.',
        })
      for (const inner of rows.filter((row) => row.type === 'section'))
        problems.push({
          file: file.path,
          line: at(inner),
          message: `The drop-down "${String(inner.id)}" is inside the drop-down "${String(section.id)}".`,
          fix: 'Move it out to the screen\'s own "items": a drop-down holds rows, never another drop-down.',
        })
    }
  }
  return problems
}
