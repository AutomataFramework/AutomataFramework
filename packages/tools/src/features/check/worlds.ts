import { beside } from '../../lib/beside.ts'
import type { LinkCheck } from '@automataframework/core'
import type { ZodType } from 'zod'

type WorldsModule = {
  worldKinds3D: Record<string, ZodType>
  worldComponents3D: Record<string, ZodType>
  worldLinks3D: readonly LinkCheck[]
}
export const worldsFor = (cwd: string) => beside<WorldsModule>(cwd, '@automataframework/worlds', 'index')
