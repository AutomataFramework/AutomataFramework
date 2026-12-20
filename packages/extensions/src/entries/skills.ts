import type { Extension } from '@automataframework/core'
import { skillsSchema } from '../features/skills/skills.ts'
import { actions } from '../features/skills/actions.ts'
import { tab } from '../lib/tab.ts'
import { check } from '../features/skills-check/check.ts'
export * from '../features/skills/skills.ts'
export const skills: Extension = {
  check,
  name: 'skills',
  prefixes: ['skills.'],
  facts: ['skill.'],
  kinds: { skills: skillsSchema },
  actions,
  tabs: { skills: tab('skills') },
}
