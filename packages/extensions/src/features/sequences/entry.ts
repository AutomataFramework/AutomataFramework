import type { Extension } from '@automataframework/core'
import { actions, sequenceSchema } from '../sequences-check/schema.ts'
import { check } from '../sequences-check/check.ts'
export { sequenceProblems } from '../sequences-check/check.ts'
export {
  sequenceSchema,
  reservedStepPrefixes,
  frameworkStepParams,
  type SequenceFile,
} from '../sequences-check/schema.ts'
export { cameraStepParams3D } from '../camera-steps-3d/steps.ts'
export * from './sequencer.ts'
export const sequences: Extension = {
  name: 'sequences',
  needs: ['talk', 'paths'],
  prefixes: ['sequences.'],
  facts: ['sequence.'],
  kinds: { sequence: sequenceSchema },
  actions,
  check,
}
