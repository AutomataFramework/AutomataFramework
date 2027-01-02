// Lists every made file in public/automata.json with its size and hash. Run it after a sound, picture or model changes.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { firstUid } from '@automataframework/core'
import { pictures } from './pictures.ts'
import { sounds } from './sounds.ts'

const folder = join(import.meta.dirname, '../public')
const path = join(folder, 'automata.json')
const manifest = JSON.parse(readFileSync(path, 'utf8')) as { content: Row[]; assets: Row[] }
type Row = { id: string; uid: string; kind: string; path: string; sha256?: string; bytes?: number }
const made = [
  ...Object.keys(sounds).map((id) => ({ id, kind: 'sound', path: `sounds/${id}.wav` })),
  ...Object.keys(pictures).map((id) => ({ id, kind: 'image', path: `built/${id}.png` })),
]
const assets = manifest.assets.filter(({ kind }) => kind !== 'sound' && kind !== 'image')
for (const { id, kind, path: file } of made) {
  const known = manifest.assets.find((row) => row.id === id && row.kind === kind)
  assets.push(known ?? { id, uid: firstUid(kind as never, id), kind, path: file })
}
for (const row of assets) {
  const bytes = readFileSync(join(folder, row.path))
  row.sha256 = createHash('sha256').update(bytes).digest('hex')
  row.bytes = bytes.length
}
manifest.assets = assets
writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n')
