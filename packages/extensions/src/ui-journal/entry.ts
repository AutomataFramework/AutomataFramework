import type { ShellExtension } from '@automataframework/shell/kit'
import Journal from './Journal.svelte'
export const journalUi: ShellExtension = { name: 'journal', tabs: { journal: Journal } }
