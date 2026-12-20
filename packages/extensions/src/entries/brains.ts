import type { Extension } from '@automataframework/core'
import { brainSchema } from '../features/brains/schema.ts'
export * from '../features/brains/schema.ts'
export type { BrainState, Brains, BrainAction, BrainStatus } from '../features/brains/tree.ts'
export * from '../features/brains/walk.ts'
export * from '../features/brains/brains.ts'
export const brains: Extension = {
  name: 'brains',
  prefixes: ['brains.'],
  needs: ['paths'],
  kinds: { brain: brainSchema },
}
