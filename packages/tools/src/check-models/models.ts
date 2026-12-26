import { processModels, type BakeRequest, type Baker } from './bake.ts'
import { type KindMap, package3D, readerFor, assetReader } from './read-model.ts'
import { worldsFor } from './worlds.ts'
import { gravityProblems, physicsFor } from './physics.ts'
import { existsSync, readFileSync } from 'node:fs'
import { beside } from '../lib/beside.ts'
import { join } from 'node:path'
import type { Content, Manifest, Problem } from '@automataframework/core'
import { parseJson } from '@automataframework/core'

export async function cameraKindsFor(cwd: string): Promise<KindMap> {
  const cameras3D = (await readerFor(cwd))?.camerasKind
  return cameras3D ? { cameras3D } : {}
}
export async function modelProblems(cwd: string, value: Manifest, lineOf: (path: (string | number)[]) => number) {
  const problems: Problem[] = []
  const entries = Array.isArray(value?.content) ? value.content : []
  const environment = entries.findIndex((entry) => entry?.kind === 'environment3D')
  function missing(index: number, what: string, packageName = '3d') {
    problems.push({
      file: 'automata.json',
      line: lineOf(['content', index, 'kind']),
      message: `This game lists ${what === 'environment3D' ? 'an' : 'a'} ${what} file.`,
      fix: `Add @automataframework/${packageName} beside the game.`,
    })
  }
  if (environment >= 0 && !(await worldsFor(cwd))?.worldKinds.environment3D)
    missing(environment, 'environment3D', 'worlds')
  const models = Array.isArray(value?.assets) && value.assets.some((asset) => asset?.kind === 'model3D')
  const look = preset(value?.look3D)
  if (typeof look === 'string') {
    const path = join(cwd, 'package.json')
    const parsed = existsSync(path) ? parseJson(readFileSync(path, 'utf8')) : undefined
    const dependencies = parsed?.ok
      ? (parsed.value as { dependencies?: Record<string, unknown> } | null)?.dependencies
      : undefined
    const builtIn =
      ['plain', 'automata', 'vintage', 'modern'].includes(look) ||
      entries.some((entry) => entry.kind === 'look3D' && entry.id === look)
    for (const name of builtIn ? [package3D] : [package3D, look])
      if (typeof dependencies?.[name] !== 'string')
        problems.push({
          file: 'automata.json',
          line: lineOf(['look3D']),
          message: `The look "${look}" needs ${name}.`,
          fix: `Add ${name} to dependencies in package.json.`,
        })
  }
  const files = [
    'scene3D',
    'prefab3D',
    'prop3D',
    'blueprint3D',
    'material3D',
    'look3D',
    'atmosphere3D',
    'figure3D',
    'pose3D',
    'clip3D',
    'animation3D',
  ]
    .map((kind) => ({ kind, index: entries.findIndex((entry) => entry?.kind === kind) }))
    .filter(({ index }) => index >= 0)
  if (!files.length && !models) return problems
  const reader = await readerFor(cwd)
  for (const { kind, index } of files)
    if (!reader?.sceneKinds?.[kind] && !reader?.figureKinds?.[kind]) missing(index, kind)
  if (!models) return problems
  const baker = await beside<Baker>(cwd, package3D, 'bake')
  const read = reader?.readModel ?? (await assetReader(cwd))?.readModel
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
      reader?.figureModelProblems &&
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
  const baker = await beside<Baker>(cwd, package3D, 'bake')
  const reader = await readerFor(cwd)
  const physics = await physicsFor(cwd)
  const worlds = await worldsFor(cwd)
  const kinds: KindMap = {
    ...reader?.sceneKinds,
    ...(reader?.path3D && { path3D: reader.path3D }),
    ...reader?.figureKinds,
    ...reader?.effectKinds,
    ...physics?.physicsKinds2D,
    ...physics?.physicsKinds3D,
    ...worlds?.worldKinds,
  }
  const checks = [
    ...(reader ? [reader.sceneCheck] : []),
    ...(reader?.cutsceneCheck ? [reader.cutsceneCheck] : []),
    ...(reader?.cameraCheck ? [reader.cameraCheck] : []),
    ...(reader?.figureCheck ? [reader.figureCheck] : []),
    ...(worlds?.worldLinks ?? []),
  ]
  if (reader?.effectCheck) checks.push(reader.effectCheck)
  if (reader && (physics || worlds || reader.cameraComponents || reader.effectComponents)) {
    const components = {
      ...physics?.physicsComponents3D,
      ...worlds?.worldComponents,
      ...reader.effectComponents,
      ...reader.cameraComponents,
    }
    kinds.scene3D = reader.sceneKind3D({ components })
    if (reader.prefabKind) kinds.prefab3D = reader.prefabKind({ components })
  }
  const texts = new Map<string, string>()
  return {
    kinds,
    inspect(path: string, text: string) {
      if (checks.length || physics?.physicsKinds2D) texts.set(path, text)
    },
    problems(content: Content) {
      if (request && (!baker || !reader?.figureModelProblems))
        return [
          {
            file: 'automata.json',
            line: 1,
            message: 'Baking needs the 3D package.',
            fix: 'Install @automataframework/3d with bake support.',
          },
        ]
      const gravity = gravityProblems(content, texts)
      if (!checks.length) return gravity
      const settings = content.manifest.content.find((entry) => entry.kind === 'physics3D')
      const layers = settings ? (content.files[settings.id] as { layers: string[] }).layers : ['world']
      const problems: Problem[] = gravity
      // Link checks annotate local copies with source lines. The content snapshot stays frozen.
      const files = { ...content.files }
      const prefabs = new Map<string, unknown>()
      for (const { kind, id } of content.manifest.content) {
        if (kind !== 'prefab3D') continue
        const target = files[id] as { objects?: unknown } | undefined
        if (Array.isArray(target?.objects)) prefabs.set(id, target)
      }
      const prefabFiles = Object.fromEntries(prefabs)
      for (const entry of content.manifest.content) {
        const matching = checks.filter(
          (check) => check.kind === entry.kind || (entry.kind === 'prefab3D' && check.kind === 'scene3D'),
        )
        if (reader?.effectCheck && (entry.kind === reader.sceneCheck.kind || entry.kind === 'prefab3D'))
          matching.push(reader.effectCheck)
        if (!matching.length) continue
        const parsed = parseJson(texts.get(entry.path) ?? '')
        if (!parsed.ok) continue
        const scene = { ...(content.files[entry.id] as object) }
        files[entry.id] = scene
        for (const check of matching) check.locate(scene, parsed.lineOf)
        if (physics && reader && entry.kind === reader.sceneCheck.kind) {
          let resolved: unknown
          try {
            resolved = reader.resolveScene(scene, undefined, prefabFiles)
          } catch {
            continue
          }
          problems.push(...physics.physicsProblems(scene, resolved, layers, entry.path, parsed.lineOf))
        }
      }
      const input = { ...content, files, readModelBytes: (path: string) => readFileSync(join(cwd, 'public', path)) }
      if (reader?.figureModelProblems && baker) problems.push(...processModels(cwd, content, reader, baker, request))
      else if (reader?.figureModelProblems)
        problems.push(
          ...reader.figureModelProblems({
            ...content,
            readModelBytes: (path) => (existsSync(join(cwd, 'public', path)) ? input.readModelBytes(path) : undefined),
          }),
        )
      return [...checks.flatMap((check) => check.problems(input)), ...problems]
    },
  }
}

const preset = (look?: string | { preset: string }) => (typeof look === 'string' ? look : look?.preset)
export function coreText(path: string, text: string) {
  if (path !== 'automata.json') return text
  const parsed = parseJson(text)
  const value = parsed.ok ? (parsed.value as Manifest) : undefined
  const name = preset(value?.look3D)
  return name && typeof value?.look3D === 'object' ? JSON.stringify({ ...value, look3D: name }) : text
}
