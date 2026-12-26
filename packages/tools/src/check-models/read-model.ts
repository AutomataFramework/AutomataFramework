import type { ZodType } from 'zod'
import type {
  Content,
  ContentKind,
  LinkCheck,
  LoadOptions,
  Manifest,
  Problem,
  Result,
  SimulationHost,
} from '@automataframework/core'
import { beside } from '../lib/beside.ts'

/** Content kinds by name, as `loadGame` takes them. */
export type KindMap = NonNullable<LoadOptions['kinds']>
export const schemaOf = (kind: KindMap[string]) => ('safeParse' in kind ? kind : kind.schema)

type Reader = (asset: Manifest['assets'][number], bytes: Uint8Array) => Result<unknown>
export type SceneModule = {
  humanJoints3D?: Record<string, string>
  lookNotes3D?(file: unknown): readonly string[]
  sceneKind3D(options: { components: Record<string, ZodType> }): KindMap[string]
  prefabKind3D?(options: { components: Record<string, ZodType> }): KindMap[string]
  resolveScene3D(scene: unknown, state?: undefined, files?: Content['files']): unknown
  readModel3D: Reader
  sceneKinds3D: KindMap
  effectKinds3D?: KindMap
  cameraComponents3D?: Record<string, ZodType>
  effectComponents3D?: Record<string, ZodType>
  effectCheck3D?: LinkCheck
  path3D?: KindMap[string]
  cameraCheck3D?: LinkCheck
  cutsceneCheck3D?: LinkCheck
  camerasKind3D?: KindMap[string]
  sceneCheck3D: LinkCheck
  figureKinds3D?: KindMap & { figure3D?: ContentKind }
  figureCheck3D?: LinkCheck
  figureModelProblems3D?(input: Content & { readModelBytes: (path: string) => Uint8Array | undefined }): Problem[]
  loadFigures3D?(
    manifest: Content['manifest'],
    read: (path: string) => Promise<Uint8Array>,
  ): Promise<Result<ReadonlyMap<string, unknown>>>
  giveFigures3D?(figures: ReadonlyMap<string, unknown>, host: SimulationHost): void
}
export const package3D = '@automataframework/3d'
export const readerFor = (cwd: string) => beside<SceneModule>(cwd, package3D, 'scene')

export async function assetReader(cwd: string) {
  return (
    (await readerFor(cwd)) ??
    beside<Pick<SceneModule, 'readModel3D' | 'humanJoints3D'>>(cwd, '@automataframework/build-3d', 'index')
  )
}
