import { type ListedFile, type Manifest, type PlacedProblem, field } from '@automataframework/core'
import { z } from 'zod'
import { id, tabFields } from '../lib/tab.ts'
export const journalTabSchema = z.strictObject({
  ...tabFields('journal'),
  goals: field(id.optional(), { label: 'Goals file', reference: 'goals' }),
  found: field(id.optional(), { label: 'Found file', reference: 'found' }),
  talk: field(z.literal(true).optional(), { label: 'Past talks' }),
  tips: field(id.optional(), { label: 'Tips file', reference: 'tips' }),
})
export function selectProblems(files: readonly ListedFile[], manifest: Manifest) {
  const problems: PlacedProblem[] = []
  for (const file of files) {
    if (file.kind !== 'select') continue
    for (const [index, row] of (file.value as { tabs: unknown[] }).tabs.entries()) {
      const tab = journalTabSchema.safeParse(row).data
      if (!tab) continue
      if (!tab.goals && !tab.found && !tab.talk && !tab.tips)
        problems.push({
          file: file.path,
          path: ['tabs', index, 'type'],
          message: 'The Journal tab names no inner tab.',
          fix: 'Give it one of "goals", "found", "talk" and "tips".',
        })
      for (const kind of ['goals', 'found', 'tips'] as const) {
        const name = tab[kind]
        if (name && !manifest.content.some((entry) => entry.id === name && entry.kind === kind))
          problems.push({
            file: file.path,
            path: ['tabs', index, kind],
            message: `The Journal tab names the ${kind} file "${name}", which automata.json does not list.`,
            fix: 'List it under "content", or name a file that is listed.',
          })
      }
    }
  }
  return problems
}
