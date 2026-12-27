import { canonicalFiles, type FolderFiles, type Manifest, type Result } from '@automataframework/core'
import { boneNames, figureKinds, humanJoints, readGlb, readRig, type HumanBone } from '@automataframework/3d/scene'
import { z } from 'zod'
import { readBvh } from './bvh.ts'
import { fitClip, type ClipImport } from './fit.ts'
import { writeClip } from './write.ts'

const identifier = z.string().regex(/^[a-z][a-z0-9-]*$/)
const input = z.object({
  file: z.string().endsWith('.bvh').describe('BVH file in the project.'),
  template: identifier.describe('A listed base template or figure.'),
  map: z.string().endsWith('.json').describe('Human bones to BVH joint names.'),
  id: identifier.describe('Name for the new clip.'),
  frames: z
    .string()
    .regex(/^\d+:\d+$/)
    .describe('First:last, inclusive, starting at 1.'),
  loop: z.boolean().default(false).describe('Blend the last eight frames into the first.'),
  root: z.enum(['inPlace', 'travel']).default('inPlace').describe('Keep or remove horizontal travel.'),
  credit: z.string().endsWith('.json').describe('Dataset credit and licence.'),
})
const text = z.string().regex(/\S/)
const map = z.partialRecord(z.enum(Object.keys(humanJoints) as HumanBone[]), text)
const credit = z.object({
  dataset: text,
  licence: z.enum(['CC0-1.0', 'CC-BY-4.0', 'MIT']),
  licenceUrl: z.string(),
  url: text,
  line: z.string(),
  changes: z.string(),
})
const definition = z.object({ id: identifier, model: identifier, boneMap: map.optional() })
const decoder = new TextDecoder('utf-8', { fatal: true })
const encoder = new TextEncoder()
const listing = 'automata.json'

async function json(files: FolderFiles, path: string): Promise<unknown> {
  const data = await files.read(path)
  try {
    return JSON.parse(decoder.decode(data))
  } catch {
    throw Error('Check the JSON in ' + path + '.')
  }
}

async function target(files: FolderFiles, manifest: Manifest, id: string) {
  const entry = manifest.content.find((row) => row.id === id && ['baseFigureTemplate3D', 'figure3D'].includes(row.kind))
  if (!entry) throw Error('List the template or figure "' + id + '" in automata.json.')
  const file = definition.parse(await json(files, 'public/' + entry.path))
  const asset = manifest.assets.find((row) => row.id === file.model && row.kind === 'model3D')
  if (file.id !== id || !asset) throw Error('Check the template id and its model3D entry.')
  const model = await files.read('public/' + asset.path)
  const glb = readGlb(asset.path, model)
  if (!glb.ok) throw Error(glb.problems[0]!.message)
  const rig = readRig(glb.value, asset.path, boneNames('own'))
  if (!rig.ok) throw Error(rig.problems[0]!.message)
  return { model, rig: rig.value, map: file.boneMap ?? humanJoints }
}

async function save(files: FolderFiles, manifest: Manifest, { clip, glb }: ReturnType<typeof writeClip>) {
  const path = 'content/' + clip.id + '.json'
  const model = 'models/clips/' + clip.id + '.glb'
  const present = await Promise.all([files.list('public/models/clips'), files.list('public/content')])
  const paths = new Set(present.flat().map((entry) => entry.path))
  function register(rows: { id: string; path: string; kind: string }[], item: (typeof rows)[number]) {
    const prior = rows.find((row) => row.id === item.id || row.path === item.path)
    if (!prior && paths.has('public/' + item.path))
      throw Error('Refusing to overwrite unlisted file ' + item.path + '.')
    if (!prior) rows.push(item)
    else if (prior.id !== item.id || prior.path !== item.path || prior.kind !== item.kind)
      throw Error('Choose a new clip id. ' + item.id + ' conflicts with ' + prior.path + '.')
  }
  register(manifest.content, { id: clip.id, kind: clip.kind, path })
  register(manifest.assets, { id: clip.source.model, kind: 'model3D', path: model })
  const texts = canonicalFiles({ [listing]: JSON.stringify(manifest), [path]: JSON.stringify(clip) }, figureKinds)
  if (!texts[listing] || !texts[path]) throw Error('Check the game manifest and clip fields.')
  await files.writeWhole('public/' + model, glb)
  await files.writeWhole('public/' + path, encoder.encode(texts[path]))
  await files.writeWhole('public/' + listing, encoder.encode(texts[listing]))
  return [model, path, listing]
}

type Io = { files?: FolderFiles; say(line: string): void }
export const clipImport = {
  name: 'clip import',
  tool: 'clip_import',
  summary: 'Fit a BVH capture to a figure and save a credited animation.',
  input,
  async run(args: z.infer<typeof input>, { files, say }: Io): Promise<Result<string[]>> {
    try {
      if (!files) throw Error('Open a game folder to import a clip.')
      const source = await files.read(args.file)
      const motion = readBvh(args.file, decoder.decode(source))
      if (!motion.ok) return motion
      const [first, last] = args.frames.split(':').map(Number)
      const options: ClipImport = {
        id: args.id,
        loop: args.loop,
        root: args.root,
        frames: [first!, last!],
        sourceMap: map.parse(await json(files, args.map)),
        credit: credit.parse(await json(files, args.credit)),
      }
      const manifest = (await json(files, 'public/' + listing)) as Manifest
      const template = await target(files, manifest, args.template)
      const fitted = fitClip(motion.value, template, options)
      const output = writeClip(fitted, { ...options, source, template: args.template, model: template.model })
      const paths = await save(files, manifest, output)
      say('Wrote ' + paths.join(', ') + '.')
      return { ok: true, value: paths }
    } catch (error) {
      const message =
        error instanceof Error && !('code' in error) ? error.message : 'Check the project paths and permissions.'
      return {
        ok: false,
        problems: [{ file: args.file, line: 1, message, fix: 'Check the capture, map, template and credit.' }],
      }
    }
  },
}
