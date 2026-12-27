import { beside } from '../lib/beside.ts'
import type { LinkCheck } from '@automataframework/core'
import type { ZodType } from 'zod'
import type { KindMap } from './read-model.ts'

type WorldsModule = {
  worldKinds: KindMap
  worldComponents: Record<string, ZodType>
  worldLinks: readonly LinkCheck[]
}
export const worldsFor = (cwd: string) => beside<WorldsModule>(cwd, '@automataframework/worlds', 'index')
