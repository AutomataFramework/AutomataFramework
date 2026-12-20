import type { Extension } from '@automataframework/core'
import { actions } from '../features/life/actions.ts'
export * from '../features/life/life.ts'
export const life: Extension = { name: 'life', shows: { on: ['hit', 'heal'] }, prefixes: ['life.'], actions }
