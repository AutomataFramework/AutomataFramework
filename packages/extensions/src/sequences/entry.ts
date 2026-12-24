import type { Extension } from '@automataframework/core'
import { actions, sequenceKind } from './sequence-actions-schema.ts'
import { check } from './check.ts'
export { sequenceProblems } from './check.ts'
export {
  sequenceKind,
  sequenceSchema,
  reservedStepPrefixes,
  frameworkStepParams,
  type SequenceFile,
} from './sequence-actions-schema.ts'
export { cameraStepParams3D } from './steps.ts'
export * from './sequencer.ts'
export const sequences: Extension = {
  name: 'sequences',
  needs: ['talk', 'paths'],
  prefixes: ['sequences.'],
  facts: ['sequence.'],
  kinds: { sequence: sequenceKind },
  actions,
  check,
}
