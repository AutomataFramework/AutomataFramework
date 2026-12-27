import { type ListedFile, type PlacedProblem, field } from '@automataframework/core'
import { z } from 'zod'
import { id, tabFields } from '../lib/tab.ts'
/** Validates the journal tab and its content references. */
export const journalTabSchema = z.strictObject({
  ...tabFields('journal'),
  goals: field(id.optional(), { label: 'Goals file', reference: 'goals' }),
  found: field(id.optional(), { label: 'Found file', reference: 'found' }),
  talk: field(z.literal(true).optional(), { label: 'Past talks' }),
  tips: field(id.optional(), { label: 'Tips file', reference: 'tips' }),
})
/**
 * Reports problems in selection screen files.
 * @param files - Listed project resources to inspect.
 */
export function selectProblems(files: readonly ListedFile[]) {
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
    }
  }
  return problems
}
