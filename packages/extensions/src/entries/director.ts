import { check } from '../director-content/check.ts'
import type { Extension } from '@automataframework/core'
import { directorKind, missionKind, phaseParams } from '../director-content/schema.ts'
export * from '../director-content/schema.ts'
export * from '../director/module.ts'
export const director: Extension = {
  name: 'director',
  check,
  needs: ['sequences', 'goals'],
  kinds: { director: directorKind, mission: missionKind },
  actions: { phase: phaseParams },
}
