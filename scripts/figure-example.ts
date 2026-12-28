import source from '../packages/base-figures/clips/sources/100style.json' with { type: 'json' }
import { automataBase } from '../packages/base-figures/src/index.ts'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sourceHook } from './source-3d.ts'
import { processModels } from '../packages/tools/src/check-models/bake.ts'
import type { Content } from '@automataframework/core'
import { contentValue, firstUid } from '../packages/core/src/index.ts'

let ready: Promise<Content['manifest']> | undefined
export function buildPair() {
  return (ready ??= preparePair())
}

async function preparePair() {
  const hook = await sourceHook()
  try {
    const cwd = join(import.meta.dirname, '../packages/examples-3d/figure')
    const folder = join(cwd, 'public')
    const read = (path: string) => JSON.parse(readFileSync(join(folder, path), 'utf8'))
    const manifest: Content['manifest'] = read('automata.json')
    // Global setup prepares the pair before workers start. Direct preview builds prepare it once per process.
    if (!process.env.TEST_WORKER_INDEX) {
      const { authorGame3D } = await import('../packages/characters/src/authoring/commands.ts')
      const reader = await import('../packages/3d/src/scene.ts')
      const baker = await import('../packages/3d/src/bake.ts')
      const { nodeFolder } = await import('../packages/tools/src/lib/node-folder.ts')
      const io = {
        cwd,
        files: {
          project: nodeFolder(folder),
          supplied: nodeFolder(join(import.meta.dirname, '../packages/base-figures')),
        },
        say() {},
      }
      const result = await authorGame3D(io)
      if (!result.ok) throw Error(result.problems[0]!.message)
      const files: Content['files'] = {}
      for (const { id, kind, path } of manifest.content) {
        if (kind !== 'figure3D') continue
        const written = read(path)
        const figure = contentValue(reader.figureKinds.figure3D, written)
        files[id] = figure
        writeFileSync(
          join(folder, path.replace('.json', '-splat.json')),
          JSON.stringify({ ...figure, format: written.format, id: id + '-splat', surface: 'splat' }),
        )
      }
      const problems = processModels(cwd, { manifest, files }, reader, baker, io)
      if (problems.length) throw Error(problems[0]!.message)
    }
    return pairManifest(manifest)
  } finally {
    hook?.deregister()
  }
}

export function pairManifest(manifest: Content['manifest']) {
  const figures = manifest.content.filter((row) => row.kind === 'figure3D')
  const content = [...automataBase.map((f) => f.content), ...figures].flatMap((entry) => {
    const id = entry.id + '-splat'
    return [entry, { ...entry, id, uid: firstUid(entry.kind, id), path: entry.path.replace('.json', '-splat.json') }]
  })
  const assets = [...manifest.assets, ...automataBase.map((f) => f.asset)]
  for (const { id } of source.clips) {
    for (const [index, base] of automataBase.entries()) {
      const model = (index ? base.id + '-' : '') + id + '-motion'
      assets.push({
        id: model,
        kind: 'model3D',
        uid: firstUid('model3D', model),
        path: 'clips/' + base.id + '/' + id + '.glb',
      })
    }
  }
  const screens = manifest.content.filter(({ kind }) => kind !== 'appearance3D' && kind !== 'figure3D')
  for (const { id } of [...source.clips, { id: 'locomotion' }]) {
    const kind = id === 'locomotion' ? 'animation3D' : 'clip3D'
    screens.push({ id, kind, uid: firstUid(kind, id), path: 'clips/content/' + id + '.json' })
  }
  return { ...manifest, assets, content: [...content, ...screens] }
}
