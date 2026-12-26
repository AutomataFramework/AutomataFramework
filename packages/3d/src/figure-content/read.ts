import { checkFile, closestNames, type LoadedManifest, type Result } from '@automataframework/core'
import { boneNames3D } from '../rig/names.ts'
import { bindClip3D, type Clip3D } from '../rig/clips.ts'
import { readClips3D } from '../models/clips.ts'
import type { SkinModel3D } from '../models/skins.ts'
import { readPrimitives3D } from '../models/model.ts'
import { readRig3D, type Rig3D } from '../rig/rig.ts'
import { figureKinds3D, type BoneSocket3D, type FigureFile3D } from './schema.ts'

export type Figure3D = {
  id: string
  surface: 'mesh' | 'splat'
  model: string
  names?: ReturnType<typeof boneNames3D>
  sockets?: readonly BoneSocket3D[]
  rig: Rig3D
  clips: ReadonlyMap<string, Clip3D>
}
export type Figures3D = ReadonlyMap<string, Figure3D>
function failure(file: string, message: string, fix: string): Result<never> {
  return { ok: false, problems: [{ file, line: 1, message, fix }] }
}
export function readFigure3D(
  file: FigureFile3D,
  models: Readonly<Record<string, SkinModel3D>>,
  paths: Readonly<Record<string, string>>,
  figurePath = `content/${file.id}.json`,
): Result<Figure3D> {
  const { id, surface, model } = file
  const names = boneNames3D(file.rig.names, file.rig.joints)
  const missing = (key: string) =>
    failure('automata.json', `Figure "${id}" needs model "${key}".`, 'List it as a model3D asset.')
  if (!Object.hasOwn(models, model) || !models[model]) return missing(model)
  const rig = readRig3D(models[model], paths[model] ?? model, names)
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
  const clips = new Map<string, Clip3D>()
  const sources = new Set(file.clips?.map((entry) => entry.model ?? model) ?? [model])
  for (const key of sources) {
    const source = models[key]
    if (!Object.hasOwn(models, key) || !source) return missing(key)
    const path = paths[key] ?? key
    const raw = readClips3D(source, path)
    if (!raw.ok) return raw
    const entries =
      file.clips?.filter((entry) => (entry.model ?? model) === key) ??
      raw.value.map(({ name }) => ({ name, clip: name, loop: true }))
    for (const { name, clip, loop } of entries) {
      const animation = raw.value.find((item) => item.name === clip)
      if (!animation)
        return failure(path, `${path} has no clip named "${clip}".`, 'Use an animation name from that model.')
      const bound = bindClip3D(animation, rig.value, source, path, names)
      if (!bound.ok) return bound
      clips.set(name, { ...bound.value, name, loop })
    }
  }
  return {
    ok: true,
    value: { id, surface, model, names, rig: rig.value, clips, ...(file.sockets && { sockets: file.sockets }) },
  }
}
const unreadable = (path: string) =>
  failure(path, `Could not read ${path}.`, 'Check the file and its path in automata.json.')
export async function loadFigures3D(
  manifest: Pick<LoadedManifest, 'assets' | 'content'>,
  read: (path: string) => Promise<Uint8Array>,
  standalone?: (path: string) => Promise<SkinModel3D | undefined>,
): Promise<Result<Figures3D>> {
  const figures = new Map<string, Figure3D>()
  const models: Record<string, SkinModel3D> = Object.create(null)
  const paths = Object.fromEntries(
    manifest.assets.filter((asset) => asset.kind === 'model3D').map((asset) => [asset.id, asset.path]),
  )
  const entries = manifest.content.filter((entry) => entry.kind === 'figure3D')
  const files: FigureFile3D[] = []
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
    const parsed = checkFile(new TextDecoder().decode(text), entry, figureKinds3D)
    if (!parsed.ok) return parsed
    const file = parsed.value as FigureFile3D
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
    const figure = readFigure3D(file, models, paths, entries[index]!.path)
    if (!figure.ok) return figure
    figures.set(file.id, figure.value)
  }
  return { ok: true, value: figures }
}
