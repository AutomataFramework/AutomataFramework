import { readFileSync } from 'node:fs'
import { glbPictures } from '@automataframework/art'
import type { FolderFiles, Manifest } from '@automataframework/core'
import { z } from 'zod'

const metadata = z.object({
  dataset: z.string().trim().min(1),
  licence: z.enum(['CC0-1.0', 'CC-BY-4.0', 'MIT']),
  licenceUrl: z.string(),
  url: z.string(),
  changes: z.string(),
  line: z.string(),
})
type Credit = z.output<typeof metadata>

export function modelCredit(bytes: Uint8Array): Credit | undefined {
  const { model } = glbPictures(bytes)
  const { asset } = model as { asset?: { copyright?: unknown; extras?: { automataClip?: unknown } } }
  const clip = asset?.extras?.automataClip
  if (clip === undefined) return
  const fields = z.record(z.string(), z.unknown()).parse(clip)
  const input: Record<string, unknown> = { ...fields, line: asset?.copyright }
  if (input['licence'] === 'CC-BY-4.0') {
    const missing = (['line', 'licenceUrl', 'changes'] as const).filter((key) => {
      const value = input[key]
      return typeof value !== 'string' || !value.trim()
    })
    if (missing.length) throw Error('CC-BY-4.0 needs ' + missing.join(', ') + '.')
  }
  return metadata.parse(input)
}

const compare = (left: string, right: string) => (left < right ? -1 : left > right ? 1 : 0)

export async function clipCredits(files: FolderFiles, manifest: Manifest): Promise<readonly Credit[]> {
  const credits: Credit[] = []
  for (const asset of manifest.assets) {
    if (asset.kind !== 'model3D') continue
    // oxlint-disable-next-line no-await-in-loop -- keep only one model in memory
    const credit = modelCredit(await files.read(asset.path))
    if (credit) credits.push(credit)
  }
  return credits.toSorted((left, right) => compare(left.dataset, right.dataset) || compare(left.line, right.line))
}

export function notices(credits: readonly Credit[]) {
  const entries = credits.map(({ dataset, line, url, licence, licenceUrl, changes }) =>
    [dataset, line, url, licence + ' ' + licenceUrl, changes].join('\n'),
  )
  for (const licence of new Set(credits.map((credit) => credit.licence))) {
    const text = readFileSync(new URL('../../licences/' + licence + '.md', import.meta.url), 'utf8')
    entries.push(licence + '\n\n' + text.replaceAll('\r\n', '\n').trimEnd())
  }
  return [...new Set(entries)].join('\n\n') + '\n'
}
