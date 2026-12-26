import { beside } from '../lib/beside.ts'
import type { Path, Problem } from '@automataframework/core'
import type { ZodType } from 'zod'
import type { KindMap } from './read-model.ts'

type PhysicsModule = {
  physicsKinds2D?: KindMap
  physicsComponents2D?: Record<string, ZodType>
  physicsKinds3D: KindMap & Record<'physics3D' | 'movement3D', KindMap[string]>
  physicsComponents3D: Record<string, ZodType>
  physicsProblems3D(
    scene: unknown,
    resolved: unknown,
    layers: string[],
    file: string,
    lineOf: (path: Path) => number,
  ): Problem[]
}
export const physicsFor = (cwd: string) => beside<PhysicsModule>(cwd, '@automataframework/physics', 'kinds')
