import { type Extension, field } from '@automataframework/core'
import { compassItem } from '../compass/schema.ts'
import { goalsSchema } from '../journal/schema.ts'
import { actions } from '../journal/actions.ts'
import { z } from 'zod'
import { check } from '../journal/check.ts'
export * from '../compass/compass.ts'
export { compassItem }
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

/** Supplies compass data and validates references to maps for HUD pins. */
export const compass: Extension = {
  name: 'compass',
  needs: ['goals'],
  shows: { on: ['compass.turned'] },
  hudItems: { compass: compassItem },
}
