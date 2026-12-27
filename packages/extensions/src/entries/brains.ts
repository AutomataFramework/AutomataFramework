import type { Extension } from '@automataframework/core'
import { scheduleKind } from '../brains/schedule.ts'
export * from '../brains/schedule.ts'
import { brainKind } from '../brains/schema.ts'
export * from '../brains/schema.ts'
export type { BrainState, Brains, BrainAction, BrainStatus } from '../brains/tree.ts'
export * from '../brains/walk.ts'
export * from '../brains/brains.ts'
/** Registers brains and schedules with path support. */
export const brains: Extension = {
  name: 'brains',
  prefixes: ['brains.'],
  needs: ['paths'],
  kinds: { brain: brainKind, schedule: scheduleKind },
}
