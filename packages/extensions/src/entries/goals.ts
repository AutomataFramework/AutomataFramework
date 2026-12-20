import type { Extension } from '@automataframework/core'
import { goalsSchema } from '../features/goals/schema.ts'
import { actions } from '../features/goals/actions.ts'
import { z } from 'zod'
import { check } from '../features/goals/check.ts'
export * from '../features/goals/schema.ts'
export * from '../features/compass/entry.ts'
export * from '../features/goals/goals.ts'
export const goals: Extension = {
  check,
  name: 'goals',
  shows: { on: ['goal.changed'] },
  hudItems: { goal: z.looseObject({ type: z.literal('goal'), goals: z.string().min(1) }) },
  prefixes: ['goals.'],
  kinds: { goals: goalsSchema },
  actions,
}
