import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { capabilityForClass, type AssetBrief, type AssetCapability } from './contract/contract.ts'

const words = z.string().trim().min(1)
const fields = z.record(z.string(), z.json())
const briefSchema = z.object({
  format: z.literal(1),
  kind: z.literal('assetBrief'),
  id: words,
  class: words,
  subject: words,
  deliver: z.object({ file: words, format: words }),
  size: fields,
  must: z.array(words),
  mustNot: z.array(words),
  request: fields,
  prepare: fields,
})

function readOutput(folder: string, id: string, kind: string) {
  const capability = capabilityForClass(kind)
  const path = join(folder, id + '.' + kind + '.json')
  try {
    const brief = briefSchema.parse(JSON.parse(readFileSync(path, 'utf8')))
    const { deliver, size, prepare } = brief
    const place =
      capability === 'model3D'
        ? 'models/' + id + '.glb'
        : capability === 'image' || capability === 'pbr'
          ? 'textures/' + id + '.' + kind + '.png'
          : 'sounds/' + id + '.wav'
    if (
      !capability ||
      brief.id !== id ||
      brief.class !== kind ||
      deliver.file !== 'intake/' + place ||
      prepare.file !== deliver.file ||
      prepare.id !== id ||
      prepare.class !== (kind === 'reference' ? 'albedo' : kind)
    )
      throw Error()
    return { brief, capability, output: { class: kind, ...deliver, size, prepare } }
  } catch {
    throw Error('Run automata asset brief again for ' + id + '.')
  }
}

export function readBrief(
  root: string,
  name: string,
  promptSuffix: Partial<Record<AssetCapability, string>> = {},
): AssetBrief {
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
    brief: { subject, request },
  } = parts[0]!
  const requirements = parts.flatMap(({ brief }) => [
    brief.subject,
    ...brief.must,
    ...brief.mustNot.map((rule) => 'Avoid ' + rule),
  ])
  const prompt = [...new Set(requirements), promptSuffix[capability]].filter(Boolean).join('\n')
  return { id, capability, subject, request, prompt, outputs: parts.map(({ output }) => output) }
}
