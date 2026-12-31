import { checkFile, closestNames, type LoadedManifest, type Result } from '@automataframework/core'
import { eyeMarkerHeight } from './eyes.ts'
import { measureView } from '../rig/measure.ts'
import { ModelError } from '../glb/read.ts'
import { boneNames } from '../rig/names.ts'
import { bindClip, type Clip3D } from '../rig/clips.ts'
import { readClips } from '../models/clips.ts'
import type { SkinModel } from '../models/skins.ts'
import { readPrimitives3D } from '../models/model.ts'
import { readRig, type Rig } from '../rig/rig.ts'
import { figureKinds, type BoneSocket, type FigureFile } from './schema.ts'

/** Combines a model and rig with its figure surface settings. */
export type Figure = {
  id: string
  surface: 'mesh' | 'splat'
  model: string
  names?: ReturnType<typeof boneNames>
  sockets?: readonly BoneSocket[]
  regions?: FigureFile['regions']
  /** Eye height in metres measured from the bind mesh when the rig has no eye marker. */
  bindEyeHeight?: number
  /** Bind-pose heights and head enclosure in metres for first-person views. */
  view?: { eyeHeight?: number; collarHeight?: number; headRadius?: number }
  rig: Rig
  clips: ReadonlyMap<string, Clip3D>
}
/** Indexes loaded figures by ID. */
export type Figures = ReadonlyMap<string, Figure>
function failure(file: string, message: string, fix: string): Result<never> {
  return { ok: false, problems: [{ file, line: 1, message, fix }] }
}
/**
 * Resolves a figure definition against available skin models.
 * @param file - Figure definition to resolve.
 * @param models - Loaded skin models.
 * @param paths - Asset paths by key.
 * @param figurePath - Source path of the figure.
 */
export function readFigure(
  file: FigureFile,
  models: Readonly<Record<string, SkinModel>>,
  paths: Readonly<Record<string, string>>,
  figurePath = `content/${file.id}.json`,
): Result<Figure> {
  const { id, surface, model } = file
  const names = boneNames(file.rig.names, file.rig.joints)
  const missing = (key: string) =>
    failure('automata.json', `Figure "${id}" needs model "${key}".`, 'List it as a model3D asset.')
  if (!Object.hasOwn(models, model) || !models[model]) return missing(model)
  const rig = readRig(models[model], paths[model] ?? model, names)
  if (!rig.ok) return rig
  for (const socket of file.sockets ?? []) {
    if (rig.value.joints.some((joint) => joint.name === socket.joint)) continue
    const known = rig.value.joints.map((joint) => joint.name)
    return failure(
      figurePath,
      `Socket "${socket.id}" on figure "${id}" uses unknown joint "${socket.joint}".` +
        closestNames(socket.joint, known),
      'Use a joint name from the figure’s rig.',
    )
  }
  const used = new Set<string>()
  const indices = new Set<number>()
  for (const { index, sockets } of file.regions ?? []) {
    if (indices.has(index)) return failure(figurePath, 'Duplicate region index.', 'Give each region its own byte.')
    indices.add(index)
    for (const socket of sockets) {
      if (used.has(socket) || !file.sockets?.some((point) => point.id === socket))
        return failure(figurePath, 'Invalid region socket "' + socket + '".', 'Use a known socket in one region.')
      used.add(socket)
    }
  }
  const clips = new Map<string, Clip3D>()
  const sources = new Set(file.clips?.map((entry) => entry.model ?? model) ?? [model])
  for (const key of sources) {
    const source = models[key]
    if (!Object.hasOwn(models, key) || !source) return missing(key)
    const path = paths[key] ?? key
    const raw = readClips(source, path)
    if (!raw.ok) return raw
    const entries =
      file.clips?.filter((entry) => (entry.model ?? model) === key) ??
      raw.value.map(({ name }) => ({ name, clip: name, loop: true }))
    for (const { name, clip, loop } of entries) {
      const animation = raw.value.find((item) => item.name === clip)
      if (!animation)
        return failure(path, `${path} has no clip named "${clip}".`, 'Use an animation name from that model.')
      const bound = bindClip(animation, rig.value, source, path, names)
      if (!bound.ok) return bound
      clips.set(name, { ...bound.value, name, loop })
    }
  }
  const figure: Figure = {
    id,
    surface,
    model,
    names,
    rig: rig.value,
    clips,
    ...(file.regions && { regions: file.regions }),
    ...(file.sockets && { sockets: file.sockets }),
  }
  try {
    const marker = eyeMarkerHeight(figure.rig, figure.sockets)
    figure.view = measureView(models[model], names, marker)
    if (marker === undefined && figure.view.eyeHeight !== undefined) figure.bindEyeHeight = figure.view.eyeHeight
  } catch (error) {
    if (!(error instanceof ModelError)) throw error
    return failure(paths[model] ?? model, error.message, 'Check the figure mesh attributes.')
  }
  return { ok: true, value: figure }
}
const unreadable = (path: string) =>
  failure(path, `Could not read ${path}.`, 'Check the file and its path in automata.json.')
/**
 * Loads figure definitions and their models from a manifest.
 * @param manifest - Asset and content listings.
 * @param read - Reads an asset's bytes by path.
 * @param standalone - Optional loader for separate skin models.
 */
export async function loadFigures(
  manifest: Pick<LoadedManifest, 'assets' | 'content'>,
  read: (path: string) => Promise<Uint8Array>,
  standalone?: (path: string) => Promise<SkinModel | undefined>,
): Promise<Result<Figures>> {
  const figures = new Map<string, Figure>()
  const models: Record<string, SkinModel> = Object.create(null)
  const paths = Object.fromEntries(
    manifest.assets.filter((asset) => asset.kind === 'model3D').map((asset) => [asset.id, asset.path]),
  )
  const entries = manifest.content.filter((entry) => entry.kind === 'figure3D')
  const files: FigureFile[] = []
  const needed = new Set<string>()
  async function bytes(path: string) {
    try {
      return await read(path)
    } catch {
      return undefined
    }
  }
  const texts = await Promise.all(entries.map((entry) => bytes(entry.path)))
  for (const [index, entry] of entries.entries()) {
    const text = texts[index]
    if (!text) return unreadable(entry.path)
    const parsed = checkFile(new TextDecoder().decode(text), entry, figureKinds)
    if (!parsed.ok) return parsed
    const file = parsed.value as FigureFile
    files.push(file)
    needed.add(file.model)
    for (const clip of file.clips ?? []) if (clip.model) needed.add(clip.model)
  }
  const results = await Promise.all(
    [...needed]
      .filter((key) => Object.hasOwn(paths, key))
      .map(async (key) => {
        const path = paths[key]!
        if (
          files.some((file) => file.model === key) &&
          files.every((file) => file.model !== key || file.surface === 'splat')
        ) {
          const baked = path.replace(/\.glb$/, '.splat.glb')
          const points = await standalone?.(baked)
          if (points) {
            models[key] = points
            return
          }
        }
        const data = await bytes(path)
        if (!data) return unreadable(path)
        const result = readPrimitives3D(path, data, 4, () => true)
        if (!result.ok) return result
        models[key] = { ...result.value, meshes: [] }
      }),
  )
  for (const result of results) if (result) return result
  for (const [index, file] of files.entries()) {
    const figure = readFigure(file, models, paths, entries[index]!.path)
    if (!figure.ok) return figure
    figures.set(file.id, figure.value)
  }
  return { ok: true, value: figures }
}
