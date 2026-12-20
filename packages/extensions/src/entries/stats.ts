import type { Extension } from '@automataframework/core'
import { statsSchema } from '../features/stats/stats.ts'
import { actions } from '../features/stats/actions.ts'
import { tab } from '../lib/tab.ts'
import { check } from '../features/stats/check.ts'
export * from '../features/stats/stats.ts'
export const stats: Extension = {
  check,
  name: 'stats',
  prefixes: ['stats.'],
  facts: ['stat.', 'achievement.'],
  kinds: { stats: statsSchema },
  actions,
  tabs: { stats: tab('stats') },
}
