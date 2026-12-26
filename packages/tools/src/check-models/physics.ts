import { beside } from '../lib/beside.ts'
import type { Path, Problem, Content } from '@automataframework/core'
import type { ZodType } from 'zod'
import type { KindMap } from './read-model.ts'

type PhysicsModule = {
  physicsKinds2D?: KindMap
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
export function gravityProblems({ manifest, files }: Content): Problem[] {
  const physics = manifest.content.find((entry) => entry.kind === 'physics2D')
  const gravity = physics ? (files[physics.id] as { gravity2D?: { x: number; y: number } })?.gravity2D : undefined
  if (gravity?.x === 0 && gravity.y === 0) return []
  return manifest.content
    .filter((entry) => entry.kind === 'movement2D' && (files[entry.id] as { mode?: string })?.mode === 'topDown')
    .map((entry) => ({
      file: entry.path,
      line: 1,
      message: 'The topDown controller in "' + entry.id + '" needs a world without gravity.',
      fix: 'Set gravity2D to { "x": 0, "y": 0 } in physics2D.',
    }))
}
export const physicsFor = (cwd: string) => beside<PhysicsModule>(cwd, '@automataframework/physics', 'kinds')
