import type { Problem } from '@automataframework/core'
import type { Loaded } from '../check-words/words.ts'

type Row = { type?: unknown; id?: unknown; items?: unknown }

/** The keys of the JSON object around the offset `at`, its own only, with every nested object and list left out. */
function ownKeys(text: string, at: number): string {
  let start = at
  for (let depth = 0; start > 0; start -= 1) {
    const char = text[start] ?? ''
    if ('}]'.includes(char)) depth += 1
    else if ('{['.includes(char) && depth-- === 0) break
  }
  let own = ''
  for (let index = start + 1, depth = 0; index < text.length && depth >= 0; index += 1) {
    const char = text[index] ?? ''
    if ('{['.includes(char)) depth += 1
    else if ('}]'.includes(char)) depth -= 1
    else if (depth === 0) own += char
  }
  return own
}

/** The line of the drop-down's own `"id": "<id>"`, never a row's or a note's of the same name; else the first line. */
const lineOf = (text: string, id: unknown): number => {
  const named = new RegExp(`"id"\\s*:\\s*"${String(id).replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g')
  for (const found of text.matchAll(named))
    if (/"type"\s*:\s*"section"/.test(ownKeys(text, found.index))) return text.slice(0, found.index).split('\n').length
  return 1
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
