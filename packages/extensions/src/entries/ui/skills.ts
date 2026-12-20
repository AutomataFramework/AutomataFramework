import type { ShellExtension } from '@automataframework/shell/kit'
import Skills from '../../features/ui-skill-tree/Skills.svelte'
export const skillsUi: ShellExtension = { name: 'skills', tabs: { skills: Skills } }
