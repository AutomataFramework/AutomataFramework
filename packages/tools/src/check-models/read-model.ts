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
  humanJoints?: Record<string, string>
  lookNotes?(file: unknown): readonly string[]
  sceneKind3D(options: { components: Record<string, ZodType> }): KindMap[string]
  prefabKind?(options: { components: Record<string, ZodType> }): KindMap[string]
  resolveScene(scene: unknown, state?: undefined, files?: Content['files']): unknown
  readModel: Reader
  sceneKinds: KindMap
  effectKinds?: KindMap
  cameraComponents?: Record<string, ZodType>
  effectComponents?: Record<string, ZodType>
  effectCheck?: LinkCheck
  path3D?: KindMap[string]
  cameraCheck?: LinkCheck
  cutsceneCheck?: LinkCheck
  camerasKind?: KindMap[string]
  sceneCheck: LinkCheck
  figureKinds?: KindMap & { figure3D?: ContentKind }
  figureCheck?: LinkCheck
  figureModelProblems?(input: Content & { readModelBytes: (path: string) => Uint8Array | undefined }): Problem[]
  loadFigures?(
    manifest: Content['manifest'],
    read: (path: string) => Promise<Uint8Array>,
  ): Promise<Result<ReadonlyMap<string, unknown>>>
  giveFigures?(figures: ReadonlyMap<string, unknown>, host: SimulationHost): void
}
export const package3D = '@automataframework/3d'
export const readerFor = (cwd: string) => beside<SceneModule>(cwd, package3D, 'scene')

export async function assetReader(cwd: string) {
  return (
    (await readerFor(cwd)) ??
    beside<Pick<SceneModule, 'readModel' | 'humanJoints'>>(cwd, '@automataframework/world-builder', 'index')
  )
}
