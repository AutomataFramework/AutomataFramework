import type { ShellExtension } from '@automataframework/shell/kit'
import Stats from '../../ui-skills/Stats.svelte'
export const statsUi: ShellExtension = { name: 'stats', tabs: { stats: Stats } }
