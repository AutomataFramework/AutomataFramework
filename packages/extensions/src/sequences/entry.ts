export * from './runner.ts'
export type { TriggerFilter } from './triggers.ts'
import { sceneActionParams, soundAction, type Extension } from '@automataframework/core'
import { actions, sequenceKind } from '../sequence-content/sequence-actions-schema.ts'
import { check } from '../sequence-content/check.ts'
export { sequenceProblems } from '../sequence-content/check.ts'
export {
  sequenceKind,
  sequenceSchema,
  reservedStepPrefixes,
  frameworkStepParams,
  type SequenceFile,
  type SequenceStep,
  type Sequence,
} from '../sequence-content/sequence-actions-schema.ts'
export { cameraStepParams } from '../sequence-content/steps.ts'
export * from './sequencer.ts'
/** Adds scripted sequences and their rule actions. */
export const sequences: Extension = {
  name: 'sequences',
  needs: ['talk', 'paths'],
  prefixes: ['sequences.'],
  facts: ['sequence.'],
  kinds: { sequence: sequenceKind },
  actions: { ...actions, ...sceneActionParams, sound: soundAction.params },
  check,
}
