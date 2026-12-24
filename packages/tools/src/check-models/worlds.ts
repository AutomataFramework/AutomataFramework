import { beside } from '../lib/beside.ts'
import type { LinkCheck } from '@automataframework/core'
import type { ZodType } from 'zod'
import type { KindMap } from './read-model.ts'

type WorldsModule = {
  worldKinds3D: KindMap
  worldComponents3D: Record<string, ZodType>
  worldLinks3D: readonly LinkCheck[]
}
export const worldsFor = (cwd: string) => beside<WorldsModule>(cwd, '@automataframework/worlds', 'index')
