import type { Extension } from '@automataframework/core'
import { actions, dialogueKind } from '../talk/schema.ts'
import { check } from '../talk/check.ts'
export { dialogueKind, dialogueSchema, talkProblems, type DialogueFile } from '../talk/schema.ts'
export * from '../talk/talk.ts'
/** Adds dialogue content and conversation actions. */
export const talk: Extension = {
  name: 'talk',
  prefixes: ['talk.'],
  facts: ['talk.'],
  kinds: { dialogue: dialogueKind },
  actions,
  check,
}
