import { chromium, type Browser } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { readRgba } from '../packages/3d/src/bake/read.ts'
import { serve } from '../packages/shell/tests/lib/test-game.ts'
import { chromium3DLaunchOptions } from '../tests/lib/chromium-3d.ts'
import { limitExtensions } from '../tests/lib/three-extensions.ts'
import { instrument, lateCardPasses, play, type Run } from './characterization/driver.ts'
import { count, draw } from './characterization/pipelines.ts'
import { plainData } from './characterization/plain-data.ts'

function difference(name: string, png: string) {
  const before = readRgba(readFileSync('docs/superpowers/audits/a-24d-frames/' + name + '-before.png'))
  const after = readRgba(Buffer.from(png.split(',')[1]!, 'base64'))
  if (before.width !== after.width || before.height !== after.height) throw Error('Wrong size for ' + name)
  let sum = 0
  for (const [index, value] of after.pixels.entries())
    if (index % 4 !== 3) sum += Math.abs(value - before.pixels[index]!)
  return sum / (before.width * before.height * 3)
}

async function compare(browser: Browser, url: string, variant: string, webgl: boolean) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
  const backend = webgl ? 'webgl2' : 'webgpu'
  try {
    await limitExtensions(page)
    await page.addInitScript(instrument, { webgl, timing: false })
    await page.addInitScript('window.inspectData = ' + plainData.toString())
    await page.goto(url + 'modern/?look=modern&' + variant)
    await page.waitForFunction(() => !!window.corpus)
    for (const tier of ['low', 'medium', 'high', 'ultra']) {
      const quality = tier === 'low' ? 1 : tier === 'medium' ? 2 : 3
      // oxlint-disable-next-line no-await-in-loop -- follow the same tier transitions as the corpus
      const result = await page.evaluate(play, {
        name: 'modern',
        look: 'modern',
        timing: false,
        quality,
        ultra: tier === 'ultra' && !webgl,
        picture: true,
        cardPasses: lateCardPasses.get([backend, 'modern', tier].join('/')),
      } satisfies Run)
      if (result.frame?.renderer !== backend || !('png' in result) || !result.png) throw Error('Missing ' + backend)
      const { passes } = result.frame
      const name = webgl ? 'webgl2-modern-low' : tier === 'medium' ? 'modern' : 'webgpu-modern-' + tier
      const mean = difference(name, result.png)
      console.log(
        JSON.stringify({ backend, variant, tier, mean, count: passes.length, passes, nodes: result.frame.nodes }),
      )
    }
    if (!webgl) {
      await page.addInitScript(count, false)
      await page.reload()
      await page.waitForFunction(() => !!window.corpus)
      const { counts } = await page.evaluate(draw)
      console.log(JSON.stringify({ backend, variant, counts }))
    }
  } finally {
    await page.close()
  }
}

const browser = await chromium.launch(chromium3DLaunchOptions(process.platform, ''))
const server = await serve(resolve(process.argv[2]!))
try {
  for (const webgl of [false, true])
    for (const variant of ['candidate', 'arithmetic'])
      // oxlint-disable-next-line no-await-in-loop -- each chain gets the GPU to itself
      await compare(browser, server.url, variant, webgl)
} finally {
  await browser.close()
  await server.close()
}
