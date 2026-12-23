import type { ShellExtension } from '@automataframework/shell/kit'
import Skills from '../../ui-skills/Skills.svelte'
export const skillsUi: ShellExtension = { name: 'skills', tabs: { skills: Skills } }
