import { processModels, type BakeRequest, type Baker } from './bake.ts'
import { worldsFor } from './worlds.ts'
import { physicsFor } from './physics.ts'
import type { ZodType } from 'zod'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  type Content,
  type LinkCheck,
  type Manifest,
  parseJson,
  type Problem,
  type Result,
} from '@automataframework/core'

type Asset = Manifest['assets'][number]
type Reader = (asset: Asset, bytes: Uint8Array) => Result<unknown>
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
  giveFigures3D?(figures: ReadonlyMap<string, unknown>): void
}
async function moduleFor<Entry extends 'scene' | 'bake'>(
  cwd: string,
  entryName: Entry,
): Promise<{ scene: SceneModule; bake: Baker }[Entry] | undefined> {
  const name = '@automataframework/3d'
  const folders = createRequire(join(cwd, 'package.json')).resolve.paths(name) ?? []
  const entries = import.meta.url.endsWith('.ts')
    ? [`src/${entryName}.ts`, `dist/${entryName}.js`]
    : [`dist/${entryName}.js`, `src/${entryName}.ts`]
  const entry = folders
    .flatMap((folder) => entries.map((path) => join(folder, name, path)))
    .find((path) => existsSync(path))
  if (entry) return import(pathToFileURL(entry).href)
}
export const readerFor = (cwd: string) => moduleFor(cwd, 'scene')
export async function cameraKindsFor(cwd: string): Promise<Record<string, ZodType>> {
  const schema = (await readerFor(cwd))?.camerasKind3D
  return schema ? { cameras3D: schema } : {}
}
export async function modelProblems(cwd: string, value: Manifest, lineOf: (path: (string | number)[]) => number) {
  const problems: Problem[] = []
  const environment = Array.isArray(value?.content)
    ? value.content.findIndex((entry) => entry?.kind === 'environment3D')
    : -1
  if (environment >= 0 && !(await worldsFor(cwd))?.worldKinds3D.environment3D)
    problems.push({
      file: 'automata.json',
      line: lineOf(['content', environment, 'kind']),
      message: 'This game lists an environment3D file.',
      fix: 'Add @automataframework/worlds beside the game.',
    })
  const scene = Array.isArray(value?.content) ? value.content.findIndex((entry) => entry?.kind === 'scene3D') : -1
  const models = Array.isArray(value?.assets) && value.assets.some((asset) => asset?.kind === 'model3D')
  if (typeof value?.look3D === 'string') {
    const path = join(cwd, 'package.json')
    const parsed = existsSync(path) ? parseJson(readFileSync(path, 'utf8')) : undefined
    const dependencies = parsed?.ok
      ? (parsed.value as { dependencies?: Record<string, unknown> } | null)?.dependencies
      : undefined
    const required = ['@automataframework/3d']
    if (!['plain', 'automata'].includes(value.look3D)) required.push(value.look3D)
    for (const name of new Set(required))
      if (typeof dependencies?.[name] !== 'string')
        problems.push({
          file: 'automata.json',
          line: lineOf(['look3D']),
          message: `The look "${value.look3D}" needs ${name}.`,
          fix: `Add ${name} to dependencies in package.json.`,
        })
  }
  const figure = Array.isArray(value?.content) ? value.content.findIndex((entry) => entry?.kind === 'figure3D') : -1
  if (scene < 0 && figure < 0 && !models) return problems
  const reader = await readerFor(cwd)
  if (figure >= 0 && !reader?.figureKinds3D)
    problems.push({
      file: 'automata.json',
      line: lineOf(['content', figure, 'kind']),
      message: 'This game lists a figure3D file.',
      fix: 'Add @automataframework/3d beside the game.',
    })
  if (scene >= 0 && !reader?.sceneKinds3D)
    problems.push({
      file: 'automata.json',
      line: lineOf(['content', scene, 'kind']),
      message: 'This game lists a scene3D file.',
      fix: 'Add @automataframework/3d beside the game.',
    })
  if (!models) return problems
  const baker = await moduleFor(cwd, 'bake')
  const read = reader?.readModel3D
  for (const [index, asset] of value.assets.entries()) {
    if (asset?.kind !== 'model3D' || typeof asset.path !== 'string' || typeof asset.id !== 'string') continue
    const location = { file: 'automata.json', line: lineOf(['assets', index, 'path']) }
    let bytes: Uint8Array
    try {
      bytes = readFileSync(join(cwd, 'public', asset.path))
    } catch {
      problems.push({
        ...location,
        message: asset.path + ' is missing.',
        fix: 'Add the file or correct its path in automata.json.',
      })
      continue
    }
    if (!read) {
      problems.push({
        ...location,
        message: 'The game lists a model but has no 3D reader.',
        fix: 'Install @automataframework/3d beside the game.',
      })
      continue
    }
    const result = read(asset, bytes)
    if (
      baker &&
      reader?.figureModelProblems3D &&
      !result.ok &&
      result.problems[0]?.message === asset.path + ' has no splats in it.' &&
      read({ ...asset, surface: 'mesh' }, bytes).ok
    )
      continue
    if (!result.ok) for (const problem of result.problems) problems.push({ ...problem, ...location })
  }
  return problems
}

export async function scenesFor(cwd: string, request?: BakeRequest) {
  const baker = await moduleFor(cwd, 'bake')
  const reader = await readerFor(cwd)
  const physics = await physicsFor(cwd)
  const worlds = await worldsFor(cwd)
  const kinds = {
    ...reader?.sceneKinds3D,
    ...reader?.figureKinds3D,
    ...reader?.effectKinds3D,
    ...physics?.physicsKinds3D,
    ...worlds?.worldKinds3D,
  }
  const checks = [
    ...(reader ? [reader.sceneCheck3D] : []),
    ...(reader?.figureCheck3D ? [reader.figureCheck3D] : []),
    ...(worlds?.worldLinks3D ?? []),
  ]
  if (reader?.effectCheck3D) checks.push(reader.effectCheck3D)
  if (reader && (physics || worlds || reader.cameraComponents3D || reader.effectComponents3D))
    kinds.scene3D = reader.sceneKind3D({
      components: {
        ...physics?.physicsComponents3D,
        ...worlds?.worldComponents3D,
        ...reader.effectComponents3D,
        ...reader.cameraComponents3D,
      },
    })
  const texts = new Map<string, string>()
  return {
    kinds,
    inspect(path: string, text: string) {
      if (checks.length) texts.set(path, text)
    },
    problems(content: Content) {
      if (request && (!baker || !reader?.figureModelProblems3D))
        return [
          {
            file: 'automata.json',
            line: 1,
            message: 'Baking needs the 3D package.',
            fix: 'Install @automataframework/3d with bake support.',
          },
        ]
      if (!checks.length) return []
      const settings = content.manifest.content.find((entry) => entry.kind === 'physics3D')
      const layers = settings ? (content.files[settings.id] as { layers: string[] }).layers : ['world']
      const problems: Problem[] = []
      for (const entry of content.manifest.content) {
        const matching = checks.filter((check) => check.kind === entry.kind)
        if (reader?.effectCheck3D && entry.kind === reader.sceneCheck3D.kind) matching.push(reader.effectCheck3D)
        if (!matching.length) continue
        const parsed = parseJson(texts.get(entry.path) ?? '')
        if (!parsed.ok) continue
        const scene = content.files[entry.id] as object
        for (const check of matching) check.locate(scene, parsed.lineOf)
        if (physics && reader && entry.kind === reader.sceneCheck3D.kind) {
          let resolved: unknown
          try {
            resolved = reader.resolveScene3D(scene)
          } catch {
            continue
          }
          problems.push(...physics.physicsProblems3D(scene, resolved, layers, entry.path, parsed.lineOf))
        }
      }
      const input = { ...content, readModelBytes: (path: string) => readFileSync(join(cwd, 'public', path)) }
      if (reader?.figureModelProblems3D && baker) problems.push(...processModels(cwd, content, reader, baker, request))
      else if (reader?.figureModelProblems3D)
        problems.push(
          ...reader.figureModelProblems3D({
            ...content,
            readModelBytes: (path) => (existsSync(join(cwd, 'public', path)) ? input.readModelBytes(path) : undefined),
          }),
        )
      return [...checks.flatMap((check) => check.problems(input)), ...problems]
    },
  }
}
