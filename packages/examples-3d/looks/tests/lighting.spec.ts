import { test, expect, type Page } from '@playwright/test'
import { join } from 'node:path'
import type { Stage3D, Targets3D } from '@automataframework/3d'
import { buildLooks, buildModern, buildOrbit, buildProps } from '../../../../scripts/preview.ts'
import { options } from '../../camera/browser.ts'
type Pools = { strength: number }[]
type Browser = typeof globalThis & {
  __automata: { state(): { game: { progress: number } } }
  __automata3D: {
    stage: Stage3D & { setQuality?: Stage3D['quality']; contactPools?: Pools }
    read(): Promise<Targets3D>
    path?: { quality: number; phase: number }
    contactPools?: Pools
    points: { lumens: number }[]
  }
}
test.use({
  ...options,
  viewport: { width: 640, height: 480 },
  reducedMotion: 'reduce',
  deviceScaleFactor: 1,
  isMobile: false,
})
const builds = { looks: buildLooks, props: buildProps, orbit: buildOrbit, modern: buildModern }
async function measure(page: Page, owners: number[], comparison: 'day' | 'contact' | 'lamps' = 'day') {
  return page.evaluate(
    async ({ ids, mode }) => {
      const view = (globalThis as Browser)['__automata3D']
      const settle = async (frames: number) => {
        for (let i = 0; i < frames; i++) {
          // oxlint-disable-next-line no-await-in-loop -- let temporal history settle after each change
          await new Promise(requestAnimationFrame)
        }
        return view.read()
      }
      const frame = await settle(3)
      const { width, height, owner, colour } = frame
      const pools = view.contactPools ?? view.stage.contactPools ?? []
      const strengths = pools.map((pool) => pool.strength)
      const lamps = view.points ?? []
      const powers = lamps.map((lamp) => lamp.lumens)
      if (mode === 'contact') for (const pool of pools) pool.strength = 0
      if (mode === 'lamps') for (const lamp of lamps) lamp.lumens = 0
      // HDR retains up to 87% of the last frame. Let its contribution fall below 5%.
      const hdr = new URLSearchParams(location.search).get('look') === 'modern' && view.stage.quality3D() > 1
      const reference = mode === 'day' ? frame : await settle(hdr ? 22 : 3)
      pools.forEach((pool, i) => (pool.strength = strengths[i]!))
      lamps.forEach((lamp, i) => (lamp.lumens = powers[i]!))
      const linear = Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4))
      function value(pixels: Uint8Array, i: number) {
        return (
          0.2126 * linear[pixels[4 * i]!]! + 0.7152 * linear[pixels[4 * i + 1]!]! + 0.0722 * linear[pixels[4 * i + 2]!]!
        )
      }
      return ids.map((id) => {
        let count = 0,
          sum = 0,
          warm = 0,
          signal = 0,
          energy = 0,
          clipped = 0,
          contact = 0,
          clear = 0,
          samples = 0
        const bottom = Math.floor(owner.lastIndexOf(id) / width)
        const top = Math.floor(owner.indexOf(id) / width)
        for (let i = 0; i < width * height; i++) {
          if (owner[i] !== id) continue
          const light = value(colour, i)
          sum += light
          count++
          if (colour[i * 4]! >= 254) clipped++
          if (owner[i + 1] === id && owner[i + 6] === id && i % width < width - 6) {
            energy += (light - value(colour, i + 1)) ** 2
            signal += (light - value(colour, i + 6)) ** 2
          }
          if (reference.owner[i] === id) {
            const red = colour[4 * i]! - reference.colour[4 * i]!
            const blue = colour[4 * i + 2]! - reference.colour[4 * i + 2]!
            if (red > blue + 8 && light > value(reference.colour, i) + 0.012) warm++
          }
          // One target pixel immediately below the bottom contour, within 5 cm
          // of the feet or the crate's front edge at the fixed showcase cameras.
          const below = i + width
          if (
            mode === 'contact' &&
            Math.floor(i / width) >= bottom - (bottom - top) * 0.025 &&
            owner[below] === 1 &&
            reference.owner[below] === 1
          ) {
            contact += value(colour, below)
            clear += value(reference.colour, below)
            samples++
          }
        }
        if (!count) throw Error('Missing surface ' + id)
        const mean = sum / count
        return {
          id,
          count,
          mean,
          lightness: 116 * Math.cbrt(mean) - 16,
          detail: Math.sqrt(signal / count),
          noise: energy / signal,
          warm,
          clipped: clipped / count,
          samples,
          darkening: 1 - contact / clear,
        }
      })
    },
    { ids: owners, mode: comparison },
  )
}
function textured(rows: Awaited<ReturnType<typeof measure>>) {
  for (const row of rows) {
    expect(row.count).toBeGreaterThan(200)
    expect(row.detail).toBeGreaterThan(0.001)
    expect(row.noise).toBeLessThan(0.9)
  }
}
for (const backend of ['webgl2', 'webgpu']) {
  for (const name of Object.keys(builds) as (keyof typeof builds)[]) {
    test(name + ' surface lighting and grounding on ' + backend, async ({ page }, info) => {
      test.setTimeout(300000)
      page.setDefaultTimeout(60000)
      const folder = info.outputPath(name)
      await builds[name](folder)
      await page.route('http://localhost/' + name + '/**', (route) =>
        route.fulfill({
          path: join(folder, new URL(route.request().url()).pathname.slice(name.length + 2) || 'index.html'),
        }),
      )
      if (backend === 'webgl2')
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      const tap = (label: string | RegExp) => page.getByRole('button', { name: label, exact: true }).tap()
      const open = async (look: string) => {
        await page.goto('http://localhost/' + name + '/?look=' + look)
        await tap(/to try/)
        await tap('Start')
        await page.waitForFunction(() => window['__automata'].screen() === 'play')
        expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].stage.rendererName3D())).toBe(backend)
      }
      const quality = async (desired: 1 | 2 | 3) =>
        page.evaluate((level) => {
          const { stage, path } = (globalThis as Browser)['__automata3D']
          if (path) path.quality = level
          stage.setQuality ??= stage.quality
          stage.quality = () => stage.setQuality!(level)
          stage.quality(level)
          return stage.quality3D()
        }, desired)
      const levels = backend === 'webgl2' ? ([1] as const) : ([1, 2, 3] as const)
      if (name === 'modern') {
        await open('modern')
        const level = backend === 'webgpu' ? 3 : 1
        expect(await quality(level)).toBe(level)
        await tap('Walk')
        await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().game.progress === 1)
        await tap('Mood')
        await tap('Mood')
        const [floor, metal, bulb] = await measure(page, [1, 1010, 2000], 'lamps')
        expect(floor!.mean).toBeGreaterThanOrEqual(0.12)
        expect(floor!.warm).toBeGreaterThan(100)
        expect(metal!.mean).toBeGreaterThan(0.015)
        expect(bulb!.clipped).toBeLessThan(0.05)
        await page.evaluate(() => {
          ;(globalThis as Browser)['__automata3D'].path!.phase = 0
        })
        await tap('Mood')
        await tap('Mood')
        await tap('Mood')
        textured(await measure(page, [2002, 9, 3]))
        return
      }
      async function check(look: string) {
        await open(look)
        const day = []
        for (const level of levels) {
          // oxlint-disable-next-line no-await-in-loop -- reconfigure the same scene between measurements
          expect(await quality(level)).toBe(level)
          const ids = name === 'orbit' ? [60001] : [60001, 60002, 1, 14, 18, 26]
          // Use the same lit frame for surface detail, Day parity and the contact comparison.
          // oxlint-disable-next-line no-await-in-loop
          const rows = await measure(page, ids, 'contact')
          for (const base of rows.filter((row) => row.id >= 60001)) {
            expect(base.samples).toBeGreaterThan(2)
            expect(base.darkening, look + ' ' + level + ' ' + base.id).toBeGreaterThanOrEqual(0.15)
          }
          if (name !== 'orbit') {
            const patches = rows.filter((row) => row.id < 60001)
            if (look === 'modern') textured(patches)
            day.push(patches)
          }
        }
        if (name === 'looks') {
          await tap('Sky')
          await tap('Sky')
          const [night] = await measure(page, [1], look === 'modern' ? 'lamps' : 'day')
          expect(night!.mean).toBeGreaterThanOrEqual(0.12)
          if (look === 'modern') expect(night!.warm).toBeGreaterThan(100)
          await tap('Sky')
          expect((await measure(page, [1]))[0]!.mean).toBeGreaterThanOrEqual(0.12)
        }
        return day
      }
      const vintage = await check('vintage')
      const modern = await check('modern')
      if (name === 'looks')
        modern.forEach((rows, i) =>
          rows.forEach((row, j) => {
            expect(Math.abs(row.lightness - vintage[i]![j]!.lightness), 'owner ' + row.id).toBeLessThanOrEqual(15)
          }),
        )
    })
  }
}
