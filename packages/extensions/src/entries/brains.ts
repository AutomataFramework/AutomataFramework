import type { Extension } from '@automataframework/core'
import { brainSchema } from '../brains/schema.ts'
export * from '../brains/schema.ts'
export type { BrainState, Brains, BrainAction, BrainStatus } from '../brains/tree.ts'
export * from '../brains/walk.ts'
export * from '../brains/brains.ts'
export const brains: Extension = {
  name: 'brains',
  prefixes: ['brains.'],
  needs: ['paths'],
  kinds: { brain: brainSchema },
}
