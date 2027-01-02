import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, test } from '@playwright/test'
import { decodePng } from '../../../art/src/lib/png.ts'
import { buildModern } from '../../../../scripts/preview.ts'
import { prepare } from '../../../../scripts/characterization/unify.ts'
import { play, lateCardPasses } from '../../../../scripts/characterization/driver.ts'
import { serve } from '../../../shell/tests/lib/test-game.ts'
import { chromium3DLaunchOptions } from '../../../../tests/lib/chromium-3d.ts'
import type { Surface } from '../../src/stage/stage.ts'

test.use({
  viewport: { width: 640, height: 360 },
  deviceScaleFactor: 1,
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
test.setTimeout(240000)
let folder: string, server: Awaited<ReturnType<typeof serve>>
test.beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'materials-'))
  const prior = { ...process.env }
  try {
    process.env.AUTOMATA_CHARACTERIZE = process.env.AUTOMATA_UNIFY = '1'
    await buildModern(folder)
  } finally {
    for (const key of ['AUTOMATA_CHARACTERIZE', 'AUTOMATA_UNIFY'])
      if (prior[key] === undefined) delete process.env[key]
      else process.env[key] = prior[key]
  }
  const index = join(folder, 'index.html')
  writeFileSync(index, readFileSync(index, 'utf8').replace('<head>', '<head><link rel="icon" href="data:,">'))
  server = await serve(folder)
})
test.afterAll(async () => {
  await server?.close()
  if (folder) rmSync(folder, { recursive: true, force: true })
})
for (const api of ['webgl2', 'webgpu'])
  test(api + ' shows the material station with linked passes and projected marks', async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await prepare(page, api)
    const directory = process.env.AUTOMATA_CAPTURE_DIR ?? info.outputPath('station')
    mkdirSync(directory, { recursive: true })
    async function capture(recipe: 'outline' | 'off' | 'rim-highlight') {
      const query = recipe === 'outline' ? '' : '&recipe=' + recipe
      await page.goto(server.url + '?station=materials&look=modern' + query)
      await page.waitForFunction(() => !!window.corpus, undefined, { timeout: 120000 })
      const name = api + '-station-materials' + (recipe === 'rim-highlight' ? '-rim' : '')
      const run = {
        name,
        quality: 3 as const,
        look: 'modern',
        picture: true,
        timing: false,
        cardPasses: lateCardPasses.get(api + '/modern/high'),
      }
      await page.evaluate(play, run)
      // The shell ends the menu run before starting the playable scene.
      await page.evaluate(() => (window.corpus.stage as typeof window.corpus.stage & Surface).shutdown())
      const result = await page.evaluate(play, run)
      if (!('png' in result) || !result.png) throw Error('Missing station frame')
      const png = Buffer.from(result.png.split(',')[1]!, 'base64')
      const { rgba } = decodePng(png)
      const enamel = [0, 0]
      let magenta = 0
      for (let offset = 0; offset < rgba.length; offset += 4) {
        if (rgba[offset]! > 245 && rgba[offset + 1]! < 10 && rgba[offset + 2]! > 245) magenta++
        if (rgba[offset]! >= 120 || rgba[offset + 1]! <= 170 || rgba[offset + 2]! <= 170) continue
        const side = (offset / 4) % result.frame.width < result.frame.width / 2 ? 0 : 1
        enamel[side] = enamel[side]! + 1
      }
      expect(magenta).toBe(0)
      expect(Math.min(...enamel)).toBeGreaterThan(250)
      const { renderer, width, height, presented } = result.frame
      expect([width, height]).toEqual([640, 360])
      if (recipe !== 'off') {
        writeFileSync(join(directory, name + '.png'), png)
        writeFileSync(join(directory, name + '.json'), JSON.stringify({ renderer, width, height, presented }))
      }
      const check = await page.evaluate(async () => {
        const stage = window.corpus.stage as typeof window.corpus.stage & Surface
        const owner = stage.views.owner
        const colour = owner.targets.get('colour')
        const hdr = colour.description.format === 'rgba16float'
        if (hdr) {
          const bytes = await owner.read(colour)
          const samples = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
          if (samples.some((word) => (word & 0x7c00) === 0x7c00)) throw Error('Non-finite HDR sample')
        }
        owner.programs.shutdown()
        const active = owner.programs.seen().map((row) => row.id)
        stage.release()
        return { active, hdr, released: owner.bytes() }
      })
      expect(errors).toEqual([])
      expect(renderer).toBe(api)
      expect(check.hdr).toBe(api === 'webgpu')
      expect(check.released).toEqual({ buffers: 0, textures: 0 })
      for (const feature of [
        'runtime decals',
        recipe === 'outline' ? 'GROW' : 'FRESNEL',
        'PARALLAX',
        'DETAIL_MAP',
        'TRIPLANAR',
        'SURFACE_LAYERS',
        'MATERIAL_LOBES',
        'WEATHERING',
      ])
        expect(
          check.active.some((row) => row.includes(feature)),
          feature,
        ).toBe(true)
      return rgba
    }
    const outline = await capture('outline')
    const off = await capture('off')
    const rim = await capture('rim-highlight')
    let ink = 0,
      halo = 0,
      highlights = 0
    // The figure stands between the two enamel marks in the 640 by 360 view.
    for (let y = 55; y < 306; y++)
      for (let x = 300; x < 420; x++) {
        const index = (y * 640 + x) * 4
        const red = outline[index]!,
          green = outline[index + 1]!,
          blue = outline[index + 2]!
        if (Math.abs(red - 5) <= 1 && Math.abs(green - 10) <= 1 && Math.abs(blue - 26) <= 1) ink++
        if (red === 26 && green === 45 && blue === 90) halo++
        const redGain = rim[index]! - off[index]!
        const greenGain = rim[index + 1]! - off[index + 1]!
        const blueGain = rim[index + 2]! - off[index + 2]!
        if (greenGain > 20 && blueGain > 30 && blueGain > redGain + 20 && greenGain > redGain + 10) highlights++
      }
    expect(ink).toBeGreaterThan(500)
    expect(halo).toBe(0)
    expect(highlights).toBeGreaterThan(500)
  })
