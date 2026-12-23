import type { ShellExtension } from '@automataframework/shell/kit'
import { difficultyOf } from '../progression/entry.ts'
import DifficultyRow from './DifficultyRow.svelte'
export const difficultyUi: ShellExtension = {
  name: 'difficulty',
  difficulty: { row: DifficultyRow, read: difficultyOf },
}
