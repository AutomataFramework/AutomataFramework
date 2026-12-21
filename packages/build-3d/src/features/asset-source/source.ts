import { isDeepStrictEqual } from 'node:util'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import type { Problem } from '@automataframework/core'
import { readGlb3D, readSkin3D } from '@automataframework/3d/scene'
import { cameraLayer, fitCollision } from '../asset-collision/fit.ts'
import { sizes } from '../asset-read/read.ts'

const identifier = z.string().regex(/^[a-zA-Z0-9_-]+$/)
const positive = z.coerce.number().positive().optional()
export const input = z.object({
  file: z.string().regex(/^intake\/(?:[\w-]+\/)*[\w.-]+\.glb$/),
  id: identifier,
  class: z.enum(Object.keys(sizes) as [keyof typeof sizes, ...(keyof typeof sizes)[]]),
  origin: z.enum(['made by hand', 'recorded', 'licensed', 'generated']),
  clearance: z
    .string()
    .trim()
    .regex(/^(?=.*\d{4}-\d\d-\d\d)(?=.*[a-zA-Z])[^|\r\n]+$/),
  camera: z.enum(['world', 'props']).optional(),
  up: z.enum(['y', 'z']).optional(),
  units: z.enum(['m', 'cm']).optional(),
  height: positive,
  longest: positive,
  scale: positive,
})
type Options = z.infer<typeof input>
const hash = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex')
export function local(cwd: string, path: string) {
  let target = cwd
  for (const part of path.split('/')) {
    target = join(target, part)
    if (lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink())
      throw Error('Use a local file without symbolic links.')
  }
  return target
}
const fields = new Set(
  [
    'asset version buffers byteLength bufferViews buffer byteOffset accessors bufferView type count componentType min max',
    'meshes primitives attributes POSITION NORMAL TEXCOORD_0 COLOR_0 JOINTS_0 WEIGHTS_0 indices material',
    'nodes mesh skin skins name translation rotation scale matrix children joints inverseBindMatrices scenes scene',
    'materials pbrMetallicRoughness baseColorFactor baseColorTexture normalTexture occlusionTexture metallicRoughnessTexture',
    'index images mimeType textures source',
  ]
    .join(' ')
    .split(' '),
)
function checkFields(value: unknown) {
  if (Array.isArray(value)) value.forEach(checkFields)
  else if (value && typeof value === 'object')
    for (const [key, child] of Object.entries(value)) {
      if (!fields.has(key)) throw Error('Remove embedded metadata by preparing the model again.')
      checkFields(child)
    }
}
function describe(options: Options, sourceHash: string, bytes: Uint8Array) {
  const { file, id, ...settings } = options
  const result = readGlb3D(id, bytes)
  if (!result.ok) throw Error('Prepare the model again.')
  const model = result.value
  const buffer = Buffer.from(bytes)
  const json = buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12))
  checkFields(JSON.parse(json))
  for (const image of model.source.images) {
    const png = Buffer.from(model.views[image.bufferView!]!)
    if (image.mimeType !== 'image/png' || png.toString('hex', 0, 8) !== '89504e470d0a1a0a')
      throw Error('Prepare the embedded PNG again.')
    let offset = 8
    for (const type of ['IHDR', 'IDAT', 'IEND']) {
      if (png.toString('ascii', offset + 4, offset + 8) !== type) throw Error('Prepare the embedded PNG again.')
      offset += 12 + png.readUInt32BE(offset)
    }
    if (offset !== png.length) throw Error('Remove extra PNG data.')
  }
  if (settings.class === 'figure') {
    const skin = readSkin3D(model, id)
    if (!skin.ok || skin.value.joints.length > 64) throw Error('Prepare the skin again.')
  }
  const fit = fitCollision(model.meshes)
  return {
    id,
    ...settings,
    source: { path: file, sha256: sourceHash },
    optionsHash: hash(JSON.stringify(settings, Object.keys(settings).toSorted())),
    outputs: [{ path: 'model.glb', sha256: hash(bytes) }],
    ...fit,
    camera: cameraLayer(settings.class, fit.size, settings.camera),
    stated: settings.camera !== undefined,
  }
}
type AssetRecord = Pick<ReturnType<typeof describe>, 'id' | 'clearance' | 'source' | 'optionsHash' | 'outputs'> & {
  class: string
  origin: string
}
function row(m: AssetRecord) {
  return `| ${m.id} | ${m.class} | ${m.origin} | ${m.clearance} | ${m.source.sha256} | ${m.optionsHash} | ${m.outputs[0]!.sha256} |`
}
export function save(cwd: string, options: Options, source: Uint8Array, bytes: Uint8Array) {
  const manifest = describe(options, hash(source), bytes)
  return saveAsset(cwd, 'public/models/' + options.id, manifest, bytes)
}
export function saveAsset(cwd: string, folder: string, manifest: AssetRecord, bytes: Uint8Array) {
  const ledger = local(cwd, 'SOURCE.md')
  const prior = existsSync(ledger)
    ? readFileSync(ledger, 'utf8')
    : '| Asset | Class | Origin | Clearance | Source | Options | Prepared |\n|---|---|---|---|---|---|---|'
  const rows = prior.trimEnd().split('\n')
  const index = rows.findIndex(
    (line) => line.startsWith('| ' + manifest.id + ' |') && line.split('|').length === 9 && line !== rows[0],
  )
  rows[index < 0 ? rows.length : index] = row(manifest)
  const output = local(cwd, folder + '/' + manifest.outputs[0]!.path)
  const file = local(cwd, folder + '/manifest.json')
  mkdirSync(join(cwd, folder), { recursive: true })
  writeFileSync(output, bytes)
  writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n')
  writeFileSync(ledger, rows.join('\n') + '\n')
  return folder
}
export function checkModels3D(cwd: string, listed = new Set<string>()): Problem[] {
  let file = 'models'
  try {
    const root = local(cwd, 'public/models')
    if (!existsSync(root)) return []
    for (const id of readdirSync(root)) {
      if (listed.has('models/' + id) && lstatSync(join(root, id)).isFile()) continue
      file = 'models/' + id + '/manifest.json'
      if (!identifier.safeParse(id).success) throw Error('Remove the unlisted model file.')
      const path = local(cwd, 'public/' + file)
      if (
        !existsSync(path) ||
        readdirSync(join(root, id)).some((name) => !['model.glb', 'manifest.json'].includes(name))
      )
        throw Error('Prepare every file under models.')
      const m = JSON.parse(readFileSync(path, 'utf8'))
      if (!m.clearance?.trim()) throw Error(id + ' needs dated clearance with --clearance.')
      if (!('camera' in m)) throw Error(id + ' needs a camera layer.')
      const settings = { ...m, id, file: m.source.path }
      if (!m.stated) delete settings.camera
      const options = input.parse(settings)
      const intake = local(cwd, options.file)
      const sourceHash = existsSync(intake)
        ? hash(readFileSync(intake))
        : z
            .string()
            .regex(/^[a-f0-9]{64}$/)
            .parse(m.source.sha256)
      const expected = describe(options, sourceHash, readFileSync(local(cwd, 'public/models/' + id + '/model.glb')))
      if (!isDeepStrictEqual(m, JSON.parse(JSON.stringify(expected)))) throw Error(id + ' changed since preparation.')
      if (!readFileSync(local(cwd, 'SOURCE.md'), 'utf8').split('\n').includes(row(expected)))
        throw Error(id + ' needs its matching SOURCE.md row.')
    }
    return []
  } catch (error) {
    const message =
      error instanceof Error && error.constructor === Error && !('code' in error)
        ? error.message
        : 'Run asset prepare again with dated clearance and a valid camera layer.'
    return [{ file, line: 1, message, fix: '' }]
  }
}
