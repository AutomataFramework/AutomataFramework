import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { contentKey } from '@automataframework/core'
import { z } from 'zod'
import { capabilityForClass, isSprite, type AssetBrief, type AssetCapability } from './contract/contract.ts'

const words = z.string().trim().min(1)
const spriteFile = words.refine((path) => !path.startsWith('intake/') && contentKey(path).ok)
const spritePreparation = z.strictObject({ file: spriteFile })
const briefSchema = z.object({
  format: z.literal(1),
  kind: z.literal('assetBrief'),
  id: words,
  class: words,
  subject: words,
  deliver: z.object({ file: words, format: words }),
  size: z.record(words, z.union([z.number(), words])),
  budget: z.record(words, z.number().nonnegative()),
  must: z.array(words),
  mustNot: z.array(words),
  request: z.strictObject({
    language: words.exactOptional(),
    manner: words.exactOptional(),
    loop: z.boolean().exactOptional(),
    tiling: z.boolean().exactOptional(),
    seconds: z.number().positive().exactOptional(),
    longest: z.number().positive().exactOptional(),
    frames: z.int().positive().exactOptional(),
  }),
  prepare: z.record(z.string(), z.json()),
  // oxlint-disable-next-line unicorn/no-thenable -- Format 1 stores the next commands under this key.
  then: z.array(words).min(1),
})

function readOutput(folder: string, id: string, kind: string) {
  const capability = capabilityForClass(kind)
  const path = join(folder, id + '.' + kind + '.json')
  try {
    const brief = briefSchema.parse(JSON.parse(readFileSync(path, 'utf8')))
    const { deliver, prepare } = brief
    const sprite = isSprite(kind)
    const place =
      capability === 'model3D'
        ? 'models/' + id + '.glb'
        : capability === 'image' || capability === 'pbr' || capability === 'hdri'
          ? (sprite ? 'sprites/' : 'textures/') + id + '.' + kind + '.png'
          : 'sounds/' + id + '.wav'
    if (
      !capability ||
      brief.id !== id ||
      brief.class !== kind ||
      deliver.file !== 'intake/' + place ||
      (sprite
        ? deliver.format !== 'png' || !spritePreparation.safeParse(prepare).success
        : prepare.file !== deliver.file ||
          prepare.id !== id ||
          prepare.class !== (kind === 'reference' ? 'albedo' : kind))
    )
      throw Error()
    return { brief, capability, output: { class: kind, file: deliver.file } }
  } catch {
    throw Error('Run automata asset brief again for ' + id + '.')
  }
}

export function readBrief(root: string, name: string, promptSuffix: Partial<Record<AssetCapability, string>> = {}) {
  const missing = 'Write the brief first with automata asset brief.'
  if (!/^[a-zA-Z0-9_][\w-]*(?:\.[\w-]+)?$/.test(name)) throw Error(missing)
  const [id, kind] = name.split('.')
  const intake = join(root, 'intake')
  const folder = join(intake, 'briefs')
  if (
    !id ||
    !lstatSync(intake, { throwIfNoEntry: false })?.isDirectory() ||
    !lstatSync(folder, { throwIfNoEntry: false })?.isDirectory()
  )
    throw Error(missing)
  const classes = readdirSync(folder, { withFileTypes: true })
    .flatMap((entry) => {
      const [key, part, extension, extra] = entry.name.split('.')
      return entry.isFile() &&
        key === id &&
        part &&
        (!kind || kind === part) &&
        extension === 'json' &&
        extra === undefined
        ? [part]
        : []
    })
    .toSorted()
  if (!classes.length) throw Error(missing)
  if (classes.length > 1 && !classes.every((part) => capabilityForClass(part) === 'pbr'))
    throw Error('Name one brief, such as ' + id + '.' + classes[0] + '.')
  const parts = classes.map((part) => readOutput(folder, id, part))
  const {
    capability,
    brief: { subject, request, size, budget },
  } = parts[0]!
  const must = [...new Set(parts.flatMap(({ brief }) => brief.must))]
  const mustNot = [...new Set(parts.flatMap(({ brief }) => brief.mustNot))]
  const prompt = subject + '. ' + must.join('; ') + '. Avoid: ' + mustNot.join('; ') + '.'
  const suffix = promptSuffix[capability]
  const requestBrief: AssetBrief = {
    id,
    capability,
    subject,
    request,
    size,
    budget,
    must,
    mustNot,
    prompt: suffix ? prompt + ' ' + suffix : prompt,
    outputs: parts.map(({ output }) => output),
  }
  return { ...requestBrief, preparation: parts.map(({ brief }) => ({ prepare: brief.prepare, commands: brief.then })) }
}
