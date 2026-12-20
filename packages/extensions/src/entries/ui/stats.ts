import type { ShellExtension } from '@automataframework/shell/kit'
import Stats from '../../features/ui-stats-screen/Stats.svelte'
export const statsUi: ShellExtension = { name: 'stats', tabs: { stats: Stats } }
