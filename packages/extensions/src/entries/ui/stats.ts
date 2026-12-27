import type { ShellExtension } from '@automataframework/shell/kit'
import Stats from '../../ui-skills/Stats.svelte'
/** Provides statistics views for the game shell. */
export const statsUi: ShellExtension = { name: 'stats', tabs: { stats: Stats } }
