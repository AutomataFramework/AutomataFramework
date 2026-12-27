import { check } from '../director-content/check.ts'
import type { Extension } from '@automataframework/core'
import { directorKind, missionKind, phaseParams } from '../director-content/schema.ts'
import { musicKind, musicParams } from '../director-content/music.ts'
export * from '../director-content/music.ts'
export * from '../director-content/schema.ts'
export * from '../director/module.ts'
/** Adds director, mission and music content to the game. */
export const director: Extension = {
  name: 'director',
  check,
  needs: ['sequences', 'goals'],
  kinds: { director: directorKind, mission: missionKind, music: musicKind },
  actions: { phase: phaseParams, music: musicParams },
}
