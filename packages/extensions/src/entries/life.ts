import type { Extension } from '@automataframework/core'
import { actions } from '../levels/life-actions.ts'
export * from '../levels/life.ts'
/** Adds health and respawn actions. */
export const life: Extension = { name: 'life', shows: { on: ['hit', 'heal'] }, prefixes: ['life.'], actions }
