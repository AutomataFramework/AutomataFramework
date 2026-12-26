import { beside } from '../lib/beside.ts'
import { parseJson, type Path, type Problem, type Content } from '@automataframework/core'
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
export function gravityProblems({ manifest, files }: Content, texts: ReadonlyMap<string, string>): Problem[] {
  const physics = manifest.content.find((entry) => entry.kind === 'physics2D')
  const gravity = physics ? (files[physics.id] as { gravity2D?: { x: number; y: number } })?.gravity2D : undefined
  if (gravity?.x === 0 && gravity.y === 0) return []
  return manifest.content
    .filter((entry) => entry.kind === 'movement2D' && (files[entry.id] as { mode?: string })?.mode === 'topDown')
    .map((entry) => {
      const parsed = parseJson(texts.get(entry.path) ?? '')
      return {
        file: entry.path,
        line: parsed.ok ? parsed.lineOf(['mode']) : 1,
        message: 'The topDown controller in "' + entry.id + '" needs a world without gravity.',
        fix: 'Set gravity2D to { "x": 0, "y": 0 } in physics2D.',
      }
    })
}
export const physicsFor = (cwd: string) => beside<PhysicsModule>(cwd, '@automataframework/physics', 'kinds')
