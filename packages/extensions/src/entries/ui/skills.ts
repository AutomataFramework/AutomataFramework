import type { ShellExtension } from '@automataframework/shell/kit'
import Skills from '../../ui-skills/Skills.svelte'
/** Provides the skills tab for the game shell. */
export const skillsUi: ShellExtension = { name: 'skills', tabs: { skills: Skills } }
