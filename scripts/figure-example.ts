import { automataBase } from '../packages/base-figures/src/index.ts'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Content } from '@automataframework/core'
import { firstUid } from '../packages/core/src/index.ts'

let ready: Promise<Content['manifest']> | undefined
export function buildPair() {
  return (ready ??= preparePair())
}

async function preparePair() {
  const path = join(import.meta.dirname, '../packages/examples-3d/figure/public/automata.json')
  const manifest: Content['manifest'] = JSON.parse(readFileSync(path, 'utf8'))
  // Generate both dressed and bare clouds once before Playwright starts its workers.
  if (!process.env.TEST_WORKER_INDEX) {
    const prepare = promisify(execFile)
    const outfits = manifest.content.filter(({ kind }) => kind === 'appearance3D')
    const script = join(import.meta.dirname, 'prepare-figure.ts')
    const results = await Promise.allSettled(
      [...outfits, ...automataBase].map(({ id }) => prepare('node', [script, id])),
    )
    for (const result of results) if (result.status === 'rejected') throw result.reason
  }
  return pairManifest(manifest)
}

export function pairManifest(manifest: Content['manifest']) {
  const figures = manifest.content.filter((row) => row.kind === 'figure3D')
  const content = [...automataBase.map((f) => f.content), ...figures].flatMap((entry) => {
    const id = entry.id + '-splat'
    return [entry, { ...entry, id, uid: firstUid(entry.kind, id), path: entry.path.replace('.json', '-splat.json') }]
  })
  const assets = [...manifest.assets, ...automataBase.map((f) => f.asset)]
  const screens = manifest.content.filter(({ kind }) => kind !== 'appearance3D' && kind !== 'figure3D')
  return { ...manifest, assets, content: [...content, ...screens] }
}
