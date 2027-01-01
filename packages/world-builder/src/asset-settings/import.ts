import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { hash } from 'node:crypto'
import {
  assetSettingsKind,
  coreKinds,
  newUid,
  writeContent,
  type AssetSettings,
  type Manifest,
} from '@automataframework/core'
import { glbPictures } from '@automataframework/art/pixels'
import { humanJoints } from '@automataframework/3d/scene'
import { pictureInput } from '../picture-classes/input.ts'
import { local } from './local.ts'

const kind = assetSettingsKind()
const fields = ['class', 'up', 'camera', 'scale', 'height', 'longest', 'units'] as const
const extra = ['fit', 'tiling', 'flipGreen', 'vintage', 'palette', 'loop', 'crossfade', 'levels'] as const
export function intakeSettings(cwd: string, id: string, raw: Record<string, unknown>) {
  const sidecar = (key: string) => local(cwd, 'public/' + kind.path.replace('{id}', key))
  const slot = pictureInput.shape.class.safeParse(raw['class']).data
  // One texture set can contain an albedo, a normal and other maps with the same group id.
  if (slot && existsSync(sidecar(id))) {
    const first = kind.schema.parse(JSON.parse(readFileSync(sidecar(id), 'utf8')))
    if (first.class && first.class !== slot && pictureInput.shape.class.safeParse(first.class).success) id += '-' + slot
  }
  const file = sidecar(id)
  const listing = local(cwd, 'public/automata.json')
  const manifest: Manifest | undefined = existsSync(listing) ? JSON.parse(readFileSync(listing, 'utf8')) : undefined
  const row = manifest?.assets?.find((item) => item.id === id)
  const prior = existsSync(file) ? kind.schema.parse(JSON.parse(readFileSync(file, 'utf8'))) : undefined
  if (prior && (prior.id !== id || (prior.uid && row?.uid && prior.uid !== row.uid)))
    throw Error('Check the id and uid of ' + id + ' in its settings and automata.json.')
  const options = { ...raw }
  if (options['flip-green'] !== undefined) options['flipGreen'] = options['flip-green']
  for (const key of [...fields, ...extra]) {
    const saved =
      key !== 'levels' && Object.hasOwn(prior ?? {}, key) ? prior?.[key as keyof AssetSettings] : prior?.import?.[key]
    if (saved === undefined) continue
    if (options[key] !== undefined && !isDeepStrictEqual(options[key], saved))
      throw Error(
        '--' +
          key +
          ' is ' +
          JSON.stringify(options[key]) +
          ' but ' +
          id +
          '.meta.json sets ' +
          JSON.stringify(saved) +
          '. Edit the settings or omit the option.',
      )
    options[key] = saved
  }
  if (options['levels'] === 0) delete options['levels']
  function finish(folder: string) {
    const model = folder.startsWith('public/models/')
    const picture = folder.startsWith('public/textures/')
    if (!manifest && !model && !prior) return folder
    const name = picture ? options['class'] + '.manifest.json' : 'manifest.json'
    const record = JSON.parse(readFileSync(local(cwd, folder + '/' + name), 'utf8'))
    const path = folder.slice('public/'.length) + '/' + record.outputs[0].path
    const output = readFileSync(local(cwd, 'public/' + path))
    const type = model ? 'model3D' : picture ? 'image' : 'sound'
    const taken = new Set([...(manifest?.content ?? []), ...(manifest?.assets ?? [])].flatMap((item) => item.uid ?? []))
    const uid = row?.uid ?? prior?.uid ?? newUid(taken, type, id)
    if (!prior) {
      const settings: AssetSettings = { format: 1, id, kind: 'assetSettings', uid, sha256: record.source.sha256 }
      for (const key of fields) if (options[key] !== undefined) Object.assign(settings, { [key]: options[key] })
      const entries = extra.filter((key) => options[key] !== undefined).map((key) => [key, options[key]])
      if (entries.length) settings.import = Object.fromEntries(entries)
      if (model) {
        const { joints, images } = glbPictures(readFileSync(local(cwd, record.source.path)))
        const known = Object.entries(humanJoints).flatMap(([part, joint]) =>
          joints.has(joint) ? [[part, joint]] : joints.has(part) ? [[part, part]] : [],
        )
        if (known.length) settings.boneMap = Object.fromEntries(known)
        const marks = images
          .filter((image) => image.nearest)
          .map((image) => [
            image.index,
            { pixelArt: { origin: 'unknown', maxColours: 256, rawSha256: hash('sha256', image.bytes) } },
          ])
        if (marks.length) settings.images = Object.fromEntries(marks)
      }
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, writeContent(kind, kind.schema.parse(settings)), { flag: 'wx' })
    }
    if (manifest?.assets && (row || /^[a-z][a-z0-9-]*$/.test(id))) {
      const identity = { uid, path, sha256: hash('sha256', output), bytes: output.length }
      if (row) Object.assign(row, identity)
      else manifest.assets.push({ id, kind: type, ...identity })
      writeFileSync(listing, writeContent(coreKinds.manifest, manifest))
    }
    return folder
  }
  return { prior, options, finish }
}

export function names(source: Uint8Array, settings: AssetSettings, say: (message: string) => void) {
  const { model } = glbPictures(source)
  for (const key of ['meshes', 'materials', 'clips'] as const) {
    const items = key === 'clips' ? model.animations : model[key]
    const present = new Set(items?.flatMap((item) => item.name ?? []) ?? [])
    const saved = settings[key] ?? {}
    for (const name of Object.keys(saved)) if (!present.has(name)) say('Unused ' + key + ' setting: ' + name + '.')
    for (const name of present) if (!Object.hasOwn(saved, name)) say('New ' + key + ' name: ' + name + '.')
  }
}
