import type { Extension } from '@automataframework/core'
import { goalsSchema } from '../journal/schema.ts'
import { actions } from '../journal/actions.ts'
import { z } from 'zod'
import { check } from '../journal/check.ts'
export * from '../journal/schema.ts'
export * from '../journal/goals.ts'
export const goals: Extension = {
  check,
  name: 'goals',
  shows: { on: ['goal.changed'] },
  hudItems: { goal: z.looseObject({ type: z.literal('goal'), goals: z.string().min(1) }) },
  prefixes: ['goals.'],
  kinds: { goals: goalsSchema },
  actions,
}
