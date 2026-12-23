import type { Extension } from '@automataframework/core'
import { actions, dialogueSchema } from '../talk/schema.ts'
import { check } from '../talk/check.ts'
export { dialogueSchema, talkProblems, type DialogueFile } from '../talk/schema.ts'
export * from '../talk/talk.ts'
export const talk: Extension = {
  name: 'talk',
  prefixes: ['talk.'],
  facts: ['talk.'],
  kinds: { dialogue: dialogueSchema },
  actions,
  check,
}
