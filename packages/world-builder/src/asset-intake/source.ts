import { local } from '../asset-settings/local.ts'
export { local }
import { bakeDigest, readRgba } from '@automataframework/3d/bake'
import { checkFigure, limits, measure } from '../asset-shape/budget.ts'
import { simplify } from '../asset-shape/levels.ts'
import { render } from '../asset-shape/render.ts'
import { isDeepStrictEqual } from 'node:util'
import { row, settingsHash, missingClearance } from '../picture-classes/manifest.ts'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { contentKey, type Manifest, type Problem } from '@automataframework/core'
import { readGlb, readSkin } from '@automataframework/3d/scene'
import { cameraLayer, fitCollision } from '../asset-collision/fit.ts'
import { encode, sizes } from '../asset-shape/read.ts'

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
  pivot3D: z.object({ x: z.number(), y: z.number(), z: z.number() }).optional(),
  detailLevels: z.int().min(1).max(3).optional(),
  levels: z.object({ near: positive, middle: positive }).optional(),
})
type Options = z.infer<typeof input>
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
function checkFields(value: unknown, detail: boolean) {
  if (Array.isArray(value)) value.forEach((item) => checkFields(item, detail))
  else if (value && typeof value === 'object')
    for (const [key, child] of Object.entries(value)) {
      if (detail && key === 'extras') {
        z.strictObject({
          detailLevels: z
            .array(z.strictObject({ error: z.number().positive(), indices: z.int().nonnegative() }))
            .max(3),
        }).parse(child)
        continue
      }
      if (!fields.has(key)) throw Error('Remove embedded metadata by preparing the model again.')
      checkFields(child, detail)
    }
}
// Preparation and subsequent checks can bake the same two atlases repeatedly.
let lastRender: { modelHash: string; optionsHash: string; result: ReturnType<typeof render> } | undefined
function describe(options: Options, sourceHash: string, bytes: Uint8Array) {
  const { file, id, ...settings } = options
  const result = readGlb(id, bytes)
  if (!result.ok) throw Error('Prepare the model again.')
  const model = result.value
  const buffer = Buffer.from(bytes)
  const json = buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12))
  checkFields(JSON.parse(json), !!settings.detailLevels)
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
    checkFigure(model)
    const skin = readSkin(model, id)
    if (!skin.ok || skin.value.joints.length > 64) throw Error('Prepare the skin again.')
  }
  const modelHash = bakeDigest(bytes)
  const optionsHash = settingsHash(settings)
  const fit = fitCollision(model.meshes)
  const files: Record<string, Uint8Array> = { 'model.glb': bytes }
  function levels() {
    if (settings.class === 'figure') return
    const max = limits(settings.class)
    const near = simplify(model.meshes, Math.min(settings.levels?.near ?? Infinity, max.lod0)),
      middle = simplify(near, Math.min(settings.levels?.middle ?? Infinity, max.lod1))
    const budget = measure(settings.class, model, near, middle)
    if (lastRender?.modelHash !== modelHash || lastRender.optionsHash !== optionsHash) {
      const side = settings.class === 'prop-small' ? 64 : 128
      lastRender = { modelHash, optionsHash, result: render({ ...model, meshes: near }, fit.size, side) }
    }
    const { impostor, files: atlases } = lastRender.result
    files['lod0.glb'] = near === model.meshes ? bytes : encode({ ...model, meshes: near }, max.side)
    files['lod1.glb'] = middle === near ? files['lod0.glb'] : encode({ ...model, meshes: middle }, max.side)
    Object.assign(files, atlases)
    const chain = model.meshes.map(({ extras }) => extras)
    return { budget, impostor, ...(settings.detailLevels && { chain }) }
  }
  const detail = levels()
  const manifest = {
    id,
    ...settings,
    source: { path: file, sha256: sourceHash },
    optionsHash,
    ...detail,
    outputs: Object.entries(files).map(([path, data]) => ({
      path,
      sha256: data === bytes ? modelHash : bakeDigest(data),
    })),
    ...fit,
    camera: cameraLayer(settings.class, fit.size, settings.camera),
    stated: settings.camera !== undefined,
  }
  return { manifest, files }
}
export function save(cwd: string, options: Options, source: Uint8Array, bytes: Uint8Array) {
  const { manifest, files } = describe(options, bakeDigest(source), bytes)
  const folder = 'public/models/' + options.id
  return write(cwd, folder, 'manifest.json', manifest, new Map(Object.entries(files)))
}
export function write(
  cwd: string,
  folder: string,
  name: string,
  manifest: Parameters<typeof row>[0],
  files: Map<string, Uint8Array>,
) {
  const ledger = local(cwd, 'SOURCE.md')
  const prior = existsSync(ledger)
    ? readFileSync(ledger, 'utf8')
    : '| Asset | Class | Origin | Clearance | Source | Options | Prepared |\n|---|---|---|---|---|---|---|'
  const rows = prior.trimEnd().split('\n')
  const index = rows.findIndex(
    (line) => line.startsWith('| ' + manifest.id + ' | ' + manifest.class + ' |') && line.split('|').length === 9,
  )
  rows[index < 0 ? rows.length : index] = row(manifest)
  const outputs = Array.from(files, ([path, bytes]) => ({ path: local(cwd, folder + '/' + path), bytes }))
  const file = local(cwd, folder + '/' + name)
  mkdirSync(join(cwd, folder), { recursive: true })
  for (const output of outputs) writeFileSync(output.path, output.bytes)
  writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n')
  writeFileSync(ledger, rows.join('\n') + '\n')
  return folder
}
function sameImpostor(saved: Buffer, baked: Uint8Array) {
  const end = 45 + saved.readUInt32BE(33)
  return (
    saved.subarray(0, 33).equals(baked.subarray(0, 33)) &&
    saved.toString('ascii', 37, 41) === 'IDAT' &&
    saved.subarray(end).equals(baked.subarray(-12)) &&
    isDeepStrictEqual(readRgba(saved), readRgba(baked))
  )
}
/**
 * Checks model files and their preparation manifests.
 * @param cwd - Game project directory.
 * @param listed - Asset paths already listed in the project.
 */
export function checkModels(cwd: string, listed = new Set<string>()): Problem[] {
  let file = 'models'
  try {
    const root = local(cwd, 'public/models')
    if (!existsSync(root)) return []
    for (const id of readdirSync(root)) {
      if (listed.has('models/' + id) && lstatSync(join(root, id)).isFile()) continue
      if (id === 'clips') {
        const folder = local(cwd, 'public/models/clips')
        const entries = readdirSync(folder, { withFileTypes: true })
        if (
          entries.every((entry) => {
            const path = 'models/clips/' + entry.name
            if (!entry.isFile() || !entry.name.endsWith('.glb') || !listed.has(path)) return false
            const clip = readGlb(path, readFileSync(join(folder, entry.name)))
            return clip.ok && !clip.value.source.meshes.length && clip.value.source.animations.length > 0
          })
        )
          continue
      }
      file = 'models/' + id + '/manifest.json'
      if (!identifier.safeParse(id).success) throw Error('Remove the unlisted model file.')
      const path = local(cwd, 'public/' + file)
      const m = JSON.parse(readFileSync(path, 'utf8'))
      if (!m.clearance?.trim()) throw Error(missingClearance(id))
      if (!('camera' in m)) throw Error(id + ' needs a camera layer.')
      const settings = { ...m, id, file: m.source.path }
      if (!m.stated) delete settings.camera
      const options = input.parse(settings)
      const intake = local(cwd, options.file)
      const sourceHash = existsSync(intake)
        ? bakeDigest(readFileSync(intake))
        : z
            .string()
            .regex(/^[a-f0-9]{64}$/)
            .parse(m.source.sha256)
      const names = readdirSync(join(root, id)).filter((name) => name !== 'manifest.json')
      let main = 'models/' + id + '/model.glb'
      if (!names.includes('model.glb')) {
        const listing: Manifest = JSON.parse(readFileSync(local(cwd, 'public/automata.json'), 'utf8'))
        const moved = listing.assets.find((asset) => asset.kind === 'model3D' && asset.id === id)
        if (!moved || !contentKey(moved.path).ok || !listed.has(moved.path))
          throw Error('Restore the prepared model or run automata check --write.')
        main = moved.path
        const renamed = names.findIndex((name) => 'models/' + id + '/' + name === main)
        if (renamed >= 0) names.splice(renamed, 1)
        names.push('model.glb')
      }
      const output = (name: string) =>
        local(cwd, 'public/' + (name === 'model.glb' ? main : 'models/' + id + '/' + name))
      if (
        names.length !== m.outputs.length ||
        names.some((name) => {
          const digest = bakeDigest(readFileSync(output(name)))
          return !m.outputs.some(
            (entry: { path: string; sha256: string }) => entry.path === name && entry.sha256 === digest,
          )
        })
      )
        throw Error('Prepare every file under models.')
      const { manifest: expected, files } = describe(options, sourceHash, readFileSync(output('model.glb')))
      // A previous bake may encode the same impostor with different PNG filters. Its ledger still pins every byte.
      for (const entry of expected.outputs) {
        if (!entry.path.endsWith('.png')) continue
        const saved = readFileSync(output(entry.path))
        const digest = bakeDigest(saved)
        if (entry.sha256 !== digest && sameImpostor(saved, files[entry.path]!)) entry.sha256 = digest
      }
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
