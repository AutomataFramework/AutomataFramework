import { type Extension, field } from '@automataframework/core'
import { goalsSchema } from '../journal/schema.ts'
import { actions } from '../journal/actions.ts'
import { z } from 'zod'
import { check } from '../journal/check.ts'
export * from '../journal/schema.ts'
export * from '../journal/goals.ts'
/** Adds goal tracking and actions. */
export const goals: Extension = {
  check,
  name: 'goals',
  shows: { on: ['goal.changed'] },
  hudItems: {
    goal: z.looseObject({
      type: field(z.literal('goal'), { label: 'Type' }),
      goals: field(z.string().min(1), { label: 'Goals file', reference: 'goals' }),
    }),
  },
  prefixes: ['goals.'],
  kinds: { goals: goalsSchema },
  actions,
}
