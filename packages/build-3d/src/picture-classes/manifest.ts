import { bakeDigest3D } from '@automataframework/3d/bake'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { z } from 'zod'
import { pictureInput } from './input.ts'
import { pictureLimit } from './classes.ts'
export const pictureSource = (path: string, sources: Buffer[]) => ({
  path,
  sha256: bakeDigest3D(Buffer.concat(sources)),
  faces: sources.length > 1 ? sources.map(bakeDigest3D) : undefined,
})
export const missingClearance = (id: string) =>
  id + ' has no clearance. Run `automata asset prepare` again with `--clearance`, or remove it.'
type Entry = {
  id: string
  class: string
  origin: string
  clearance: string
  source: { sha256: string }
  optionsHash: string
  outputs: { sha256: string }[]
}
export function row(m: Entry) {
  const outputs = m.outputs
  return `| ${m.id} | ${m.class} | ${m.origin} | ${m.clearance} | ${m.source.sha256} | ${m.optionsHash} | ${outputs.map((output) => output.sha256).join(' ')} |`
}
export const settingsHash = (settings: object) =>
  bakeDigest3D(JSON.stringify(settings, [...Object.keys(settings), 'x', 'y', 'z', 'near', 'middle'].toSorted()))
const digest = z.string().regex(/^[a-f0-9]{64}$/)
const output = z.object({ path: z.string().regex(/^[\w-]+(?:\.[\w-]+)*\.png$/), sha256: digest })

export function checkPictures(
  resolve: (path: string) => string,
  provenance: z.ZodObject<{ origin: z.ZodType<string>; clearance: z.ZodString }>,
) {
  let file = 'textures'
  try {
    const root = resolve('public/textures')
    if (!existsSync(root)) return []
    const ledger = resolve('SOURCE.md')
    const schema = pictureInput
      .extend(provenance.shape)
      .omit({ file: true })
      .extend({
        source: z.object({ path: pictureInput.shape.file, sha256: digest, faces: z.array(digest).optional() }),
        optionsHash: digest,
        outputs: z.array(output).min(2),
        platformDecode: z.string().min(1).optional(),
      })
    for (const id of readdirSync(root)) {
      file = 'textures/' + id
      const folder = 'public/' + file + '/'
      const names = readdirSync(resolve(folder))
      const pending = new Set(names)
      for (const name of names.filter((item) => item.endsWith('.manifest.json'))) {
        const raw = JSON.parse(readFileSync(resolve(folder + name), 'utf8'))
        if (!raw.clearance?.trim()) return [{ file, line: 1, message: missingClearance(id), fix: '' }]
        const manifest = schema.parse(raw)
        const { source, optionsHash, outputs, platformDecode, ...options } = manifest
        if (
          options.id !== id ||
          name !== options.class + '.manifest.json' ||
          !readFileSync(ledger, 'utf8').split('\n').includes(row(manifest))
        )
          throw Error()
        const paths = source.path.split(',').map(resolve)
        if (
          paths.length > 1 &&
          (source.faces?.length !== paths.length ||
            paths.some((path, index) => existsSync(path) && bakeDigest3D(readFileSync(path)) !== source.faces?.[index]))
        )
          throw Error()
        if (
          paths.every((path) => existsSync(path)) &&
          bakeDigest3D(Buffer.concat(paths.map((path) => readFileSync(path)))) !== source.sha256
        )
          throw Error()
        if (settingsHash({ ...options, platformDecode }) !== optionsHash) throw Error()
        if ((source.path.endsWith('.webp') && !platformDecode) || !pending.delete(name)) throw Error()
        for (const item of outputs) {
          const data = readFileSync(resolve(folder + item.path))
          if (!pending.delete(item.path) || bakeDigest3D(data) !== item.sha256) throw Error()
          if (Math.max(data.readUInt32BE(16), data.readUInt32BE(20)) > pictureLimit(options.class))
            return [{ file, line: 1, message: id + ' exceeds its picture budget.', fix: '' }]
        }
      }
      if (pending.size || !names.length) throw Error()
    }
    return []
  } catch {
    return [{ file, line: 1, message: 'Prepare the changed or unlisted picture again with dated clearance.', fix: '' }]
  }
}

export function retiredCopies(
  resolve: (name: string) => string,
  id: string,
  kind: string,
  files: Map<string, Uint8Array>,
) {
  const manifest = resolve(kind + '.manifest.json')
  const copies = [id + '.vintage.png', id + '.palette.png']
  const previous = existsSync(manifest) ? z.array(output).parse(JSON.parse(readFileSync(manifest, 'utf8')).outputs) : []
  for (const copy of copies)
    if (files.has(copy) && existsSync(resolve(copy)) && !previous.some((item) => item.path === copy))
      throw Error('Choose a separate id for this picture copy.')
  const owned = new RegExp('^' + id + '\\.' + kind + '(?:\\.[0-5])?(?:\\.q1|\\.vintage|\\.palette)?\\.png$')
  const retired: string[] = []
  for (const item of previous) {
    if (files.has(item.path) || !(copies.includes(item.path) || owned.test(item.path))) continue
    const path = resolve(item.path)
    if (!existsSync(path)) continue
    if (bakeDigest3D(readFileSync(path)) !== item.sha256) throw Error('Move the changed copy before preparing again.')
    retired.push(path)
  }
  return retired
}
