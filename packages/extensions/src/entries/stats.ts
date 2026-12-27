import type { Extension } from '@automataframework/core'
import { statsSchema } from '../items/stats.ts'
import { actions } from '../items/stats-actions.ts'
import { tab } from '../lib/tab.ts'
import { check } from '../items/stats-check.ts'
export * from '../items/stats.ts'
/** Adds statistics and achievement tracking. */
export const stats: Extension = {
  check,
  name: 'stats',
  prefixes: ['stats.'],
  facts: ['stat.', 'achievement.'],
  kinds: { stats: statsSchema },
  actions,
  tabs: { stats: tab('stats') },
}
