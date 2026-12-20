import type { Extension } from '@automataframework/core'
import { actions, dialogueSchema } from '../features/talk/schema.ts'
import { check } from '../features/talk-check/check.ts'
export { dialogueSchema, talkProblems, type DialogueFile } from '../features/talk/schema.ts'
export * from '../features/talk/talk.ts'
export const talk: Extension = {
  name: 'talk',
  prefixes: ['talk.'],
  facts: ['talk.'],
  kinds: { dialogue: dialogueSchema },
  actions,
  check,
}
