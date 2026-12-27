import type { Extension } from '@automataframework/core'
import { skillsSchema } from '../progression/skills.ts'
import { actions } from '../progression/actions.ts'
import { tab } from '../lib/tab.ts'
import { check } from '../progression/check.ts'
export * from '../progression/skills.ts'
/** Adds skill content and unlock actions. */
export const skills: Extension = {
  check,
  name: 'skills',
  prefixes: ['skills.'],
  facts: ['skill.'],
  kinds: { skills: skillsSchema },
  actions,
  tabs: { skills: tab('skills') },
}
