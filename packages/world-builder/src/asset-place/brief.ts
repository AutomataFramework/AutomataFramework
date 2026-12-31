import { jointLimit } from '@automataframework/3d/scene'
import { mkdirSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import type { Result } from '@automataframework/core'
import { input as model, local } from '../asset-intake/source.ts'
import { sizes } from '../asset-shape/read.ts'
import { limits } from '../asset-shape/budget.ts'
import { figureTriangles } from '../asset-shape/figure-limit.ts'
import { classes, pictureLimit } from '../picture-classes/classes.ts'
import { classes as sounds, soundFields } from '../sounds/prepare.ts'

const words = z.string().trim().min(1)
const defaultLanguage = 'English'
const defaultManner = 'conversational'
const input = z.object({
  class: z.enum([...model.shape.class.options, ...classes, ...soundFields.shape.class.options, 'reference']),
  id: model.shape.id.regex(/^[^-]/),
  subject: words,
  longest: model.shape.longest,
  language: words.optional().meta({ default: defaultLanguage }),
  manner: words.optional().meta({ default: defaultManner }),
  loop: z.boolean().optional(),
  seconds: z.coerce.number().positive().optional(),
  tiling: z.boolean().optional(),
  origin: model.shape.origin.optional(),
  clearance: model.shape.clearance.optional(),
})
type Options = z.infer<typeof input>
const maps = {
  albedo: 'sRGB RGB without alpha or baked light',
  normal: 'linear unit normals within 4 percent, blue at least half',
  orm: 'distinct linear occlusion, roughness and metallic channels, metallic near zero or one on 95 percent',
  height: 'linear greyscale with more than 16 levels',
  emissive: 'sRGB with at least 80 percent black',
  decal: 'sRGB RGBA',
  sign: 'sRGB RGBA',
  cubemap: 'sRGB equirectangular panorama, twice as wide as tall',
}
function rules(options: Options) {
  const { id, class: kind, subject, language = defaultLanguage, manner = defaultManner, loop, tiling } = options
  const sound = soundFields.shape.class.safeParse(kind)
  if (sound.success) {
    const { stereo, seconds, bytes } = sounds[sound.data]
    const duration = options.seconds ?? seconds
    if (duration > seconds) throw Error('Use at most ' + seconds + ' seconds.')
    return {
      deliver: { file: 'intake/sounds/' + id + '.wav', format: 'WAV' },
      size: { seconds: duration },
      must: [
        'one dry event per file, at least 44,100 samples a second, peaks under full scale',
        stereo ? 'stereo bed' : 'mono',
        ...(loop ? [`loop for ${duration} seconds with the end meeting the start`] : []),
        ...(kind === 'voice' ? [`say exactly “${subject}” in ${language}, ${manner}`] : []),
      ],
      mustNot: ['reverb', 'underlying music', 'other sounds'],
      budget: { seconds, bytes },
      flags: loop ? { loop } : {},
    }
  }
  const mesh = model.shape.class.safeParse(kind)
  if (mesh.success) {
    const longest = options.longest ?? (kind === 'figure' ? 1.75 : 0.8)
    const rig = [
      `neutral pose with arms away from body, at most ${jointLimit} joints and four weights per point`,
      'pelvis, spine_01, spine_02, spine_03, neck_01, head',
      'clavicle, upperarm, lowerarm, hand, thigh, calf, foot and ball each with _l and _r suffixes',
    ]
    const camera = kind === 'structure' ? 'world' : longest > 3 ? 'props' : undefined
    return {
      deliver: { file: 'intake/models/' + id + '.glb', format: 'binary glTF, one file, textures embedded' },
      size: { longest, unit: 'metres' },
      must: [
        'one object, centred, standing on the ground, y up',
        'even, shadowless base colour, one material where possible',
        ...(kind === 'figure' ? rig : []),
      ],
      mustNot: ['ground plane or backdrop', 'baked shadows or highlights', 'text or logos'],
      budget: {
        triangles: mesh.data === 'figure' ? figureTriangles : limits(mesh.data).lod0,
        texture: sizes[mesh.data],
      },
      flags: camera ? { longest, camera } : { longest },
    }
  }
  const reference = kind === 'reference'
  const map = reference ? 'albedo' : z.enum(classes).parse(kind)
  const transparent = map === 'decal' || map === 'sign'
  return {
    deliver: { file: `intake/textures/${id}.${kind}.png`, format: 'PNG, one file per map' },
    size: { width: 1024, height: map === 'cubemap' ? 512 : 1024, pixelsPerMetre: 256 },
    must: [
      maps[map],
      'power-of-two sides',
      tiling ? 'tile horizontally and vertically' : 'no tiling required',
      ...(reference
        ? ['three-quarter front view, whole object in frame with a margin, plain neutral background, even light']
        : ['flat, straight-on view']),
      ...(transparent ? ['transparent background, opaque details and a clear 4 percent safe margin'] : []),
      ...(kind === 'sign' ? [`write exactly “${subject}” in ${language}`] : []),
    ],
    mustNot: reference ? ['cast shadow'] : ['perspective', 'directional light'],
    budget: { side: pictureLimit(map) },
    flags: tiling ? { tiling } : {},
  }
}

const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'"
const list = (items: string[]) => items.map((item) => '- ' + item).join('\n')
const describe = (fields: object) => list(Object.entries(fields).map(([key, value]) => key + ': ' + value))
function brief(options: Options) {
  const { id, class: kind, subject, origin, clearance, ...request } = options
  const { flags, ...details } = rules(options)
  const prepare = {
    file: details.deliver.file,
    id,
    class: kind === 'reference' ? 'albedo' : kind,
    ...flags,
    origin,
    clearance,
  }
  const switches = Object.entries(flags)
    .map(([name, value]) => (value === true ? ' --' + name : ` --${name} ${value}`))
    .join('')
  const provenance = [
    '--origin ' + (origin ? quote(origin) : '"${ORIGIN:?Set ORIGIN}"'),
    '--clearance ' + (clearance ? quote(clearance) : '"${CLEARANCE:?Set dated CLEARANCE}"'),
  ]
  const then = [
    `automata asset prepare ${prepare.file} ${id} --class ${prepare.class}${switches} ${provenance.join(' ')}`,
    'automata check',
  ]
  // oxlint-disable-next-line unicorn/no-thenable -- format 1 requires a command array named then.
  return { format: 1, kind: 'assetBrief', id, class: kind, subject, ...details, request, prepare, then }
}

export const assetBrief = {
  name: 'asset brief',
  tool: 'asset_brief',
  summary: 'Write a Markdown and JSON brief for one export.',
  input,
  async run(options: Options, io: { cwd: string; say(line: string): void }): Promise<Result<string[]>> {
    try {
      const data = brief(options)
      const markdown = [
        '# ' + data.id + ' (' + data.class + ')',
        data.subject,
        '## Deliver',
        describe(data.deliver),
        '## Size',
        describe(data.size),
        '## Must',
        list(data.must),
        '## Must not',
        list(data.mustNot),
        '## Budget',
        describe(data.budget),
        '## Then',
        '~~~sh\n' + data.then.join('\n') + '\n~~~',
      ].join('\n\n')
      const stem = 'intake/briefs/' + data.id + '.' + data.class
      const paths = [stem + '.md', stem + '.json']
      const files = paths.map((path) => local(io.cwd, path))
      mkdirSync(local(io.cwd, 'intake/briefs'), { recursive: true })
      for (const [index, text] of [markdown, JSON.stringify(data, null, 2)].entries()) {
        writeFileSync(files[index]!, text + '\n')
        io.say(text)
      }
      return { ok: true, value: paths }
    } catch (error) {
      const message = error instanceof Error && !('code' in error) ? error.message : 'Use a writable intake folder.'
      return { ok: false, problems: [{ file: '', line: 0, message, fix: '' }] }
    }
  },
}
