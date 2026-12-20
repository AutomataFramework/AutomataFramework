import type { ShellExtension } from '@automataframework/shell/kit'
import Journal from '../../features/ui-journal/Journal.svelte'
export const journalUi: ShellExtension = { name: 'journal', tabs: { journal: Journal } }
