import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { coreKinds, firstUid, writeContent, type PipelineManifest } from '../packages/core/src/index.ts'
import { serve } from '../packages/shell/tests/lib/test-game.ts'
import { limitExtensions } from '../tests/lib/three-extensions.ts'
import { chromium3DLaunchOptions } from '../tests/lib/chromium-3d.ts'
import { count, draw } from './characterization/pipelines.ts'
import { games } from './characterization/games.ts'

async function record(directory: string, write: boolean) {
  const browser = await chromium.launch(chromium3DLaunchOptions(process.platform, ''))
  const server = await serve(directory)
  const entries = new Map<string, PipelineManifest['entries'][number]>()
  const failed: string[] = []
  async function visit(name: string, webgl: boolean) {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
    const key = (webgl ? 'webgl2/' : 'webgpu/') + name
    try {
      await limitExtensions(page)
      await page.addInitScript(count, webgl)
      await page.goto(server.url + name + '/' + (write ? '?cold' : ''))
      await page.waitForFunction(() => !!window.corpus)
      const sample = await page.evaluate(draw)
      console.log(key, sample.entries.length, sample.counts.join(','))
      if (
        sample.renderer !== (webgl ? 'webgl2' : 'webgpu') ||
        !sample.entries.length ||
        (!write && (sample.counts[0] === 0 || sample.counts.at(-1) !== sample.counts[1]))
      )
        failed.push(key)
      for (const entry of sample.entries) entries.set(entry.id, entry)
    } finally {
      await page.close()
    }
  }
  try {
    for (const webgl of [false, true])
      for (const name of games().filter((value) => value !== 'shell' && value !== 'starter')) {
        // oxlint-disable-next-line no-await-in-loop -- one live GPU owner at a time
        await visit(name, webgl)
      }
    if (write)
      writeFileSync(
        'packages/3d/src/stage/pipelines/looks.generated.json',
        writeContent(coreKinds.pipelines, {
          format: 1,
          id: 'stage-3d',
          uid: firstUid('pipelines', 'stage-3d'),
          kind: 'pipelines',
          entries: [...entries.values()],
        }),
      )
    if (failed.length) throw Error('Check pipelines for ' + failed.join(', '))
  } finally {
    await browser.close()
    await server.close()
  }
}
await record(resolve(process.argv[2]!), process.argv.includes('--record'))
