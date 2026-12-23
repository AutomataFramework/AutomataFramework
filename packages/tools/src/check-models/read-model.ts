import type { ZodType } from 'zod'
import type { Content, LinkCheck, Manifest, Problem, Result } from '@automataframework/core'
import { beside } from '../lib/beside.ts'

type Reader = (asset: Manifest['assets'][number], bytes: Uint8Array) => Result<unknown>
export type SceneModule = {
  sceneKind3D(options: { components: Record<string, ZodType> }): ZodType
  resolveScene3D(scene: unknown): unknown
  readModel3D: Reader
  sceneKinds3D: Record<string, ZodType>
  effectKinds3D?: Record<string, ZodType>
  cameraComponents3D?: Record<string, ZodType>
  effectComponents3D?: Record<string, ZodType>
  effectCheck3D?: LinkCheck
  camerasKind3D?: ZodType
  sceneCheck3D: LinkCheck
  figureKinds3D?: Record<string, ZodType>
  figureCheck3D?: LinkCheck
  figureModelProblems3D?(input: Content & { readModelBytes: (path: string) => Uint8Array | undefined }): Problem[]
  loadFigures3D?(
    manifest: Content['manifest'],
    read: (path: string) => Promise<Uint8Array>,
  ): Promise<Result<ReadonlyMap<string, unknown>>>
  giveFigures3D?(figures: ReadonlyMap<string, unknown>, host: import('@automataframework/core').SimulationHost): void
}
export const package3D = '@automataframework/3d'
export const readerFor = (cwd: string) => beside<SceneModule>(cwd, package3D, 'scene')
