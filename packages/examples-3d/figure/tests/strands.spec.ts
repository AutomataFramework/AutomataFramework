import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium3DLaunchOptions } from '../../../../scripts/chromium-3d.ts'
import { frames, prepareStrandCapture, seed, takes, type Journey } from '../../../../scripts/strand-capture.ts'

declare global {
  interface Window {
    journey: Journey
  }
}

const capture = process.env.STRAND_CAPTURE
const compare = capture === 'legacy-vs-new' || capture?.startsWith('legacy-vs-new:')
function captureItems() {
  if (!capture) return ['H1', 'H13', 'H14']
  if (capture === 'all') return Object.keys(takes)
  if (capture === 'legacy-vs-new') return ['H1', 'H8', 'H9', 'H11']
  const ids = compare ? capture.slice('legacy-vs-new:'.length).split(',') : [capture]
  const items = new Set(ids.map((id) => id.trim()))
  for (const id of items) if (!Object.hasOwn(takes, id)) throw Error('Unknown capture ' + JSON.stringify(id))
  return [...items]
}
const items = captureItems()
const quality = process.env.STRAND_QUALITY ?? 'medium'
const look = process.env.STRAND_LOOK ?? 'plain'
let fixture: Awaited<ReturnType<typeof prepareStrandCapture>>
test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? chromium3DLaunchOptions() : {}),
})
test.beforeAll(async () => {
  test.setTimeout(300000)
  fixture = await prepareStrandCapture(items.some((id) => ['H6', 'H8', 'H12'].includes(id)))
})
for (const fps of [60, 30]) {
  test('Keeper and Watchman walk, turn and stop at ' + fps + ' fps', async ({ page, browserName }, report) => {
    test.setTimeout(capture ? 3600000 : 300000)
    if (quality !== 'low' && quality !== 'medium' && quality !== 'high' && quality !== 'ultra')
      throw Error('Unknown quality')
    if (!['plain', 'vintage', 'modern'].includes(look)) throw Error('Unknown look')
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route('http://localhost/**', (route) => {
      const key = new URL(route.request().url()).pathname.slice(1)
      if (!key)
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"></body>' })
      const body = fixture.files.get(key)
      return body ? route.fulfill({ body }) : route.fulfill({ status: 404 })
    })
    await page.goto('http://localhost/')
    await page.addScriptTag({
      type: 'module',
      content: fixture.script,
    })
    await page.waitForFunction(() => !!window.journey)
    await page.evaluate(([style, level]) => window.journey.open(style, level), [look, quality] as const)

    // Each frame consumes the preceding frame's pose history.
    /* oxlint-disable no-await-in-loop */
    for (const id of items) {
      const take = takes[id]
      if (!take) throw Error('Unknown capture ' + id)
      const log = frames(take)
      const name = [id, browserName, fps, look, quality].join('-')
      const directory = report.outputPath(name)
      mkdirSync(directory, { recursive: true })
      const record = { seed, ...take, fps, browserName, look, quality, viewport: page.viewportSize() }
      writeFileSync(join(directory, 'input.json'), JSON.stringify(record, null, 2))
      await page.evaluate((item) => window.journey.start(item), id)
      const samples: ReturnType<Journey['frame']>[] = []
      const cycles: { bytes: number; listeners: number }[] = []
      const stride = 60 / fps
      for (let tick = 0; tick < log.length; tick += stride) {
        const sample = await page.evaluate((at) => window.journey.frame(at), tick)
        samples.push(sample)
        if (
          id === 'H14' &&
          !log[tick]!.remove &&
          (log[tick + stride]?.remove || tick + stride >= log.length) &&
          tick >= 12
        ) {
          cycles.push({ bytes: sample.bytes, listeners: sample.listeners })
        }
        if (capture)
          await page.screenshot({ path: join(directory, String(samples.length - 1).padStart(4, '0') + '.png') })
      }
      const result = samples.at(-1)!
      await report.attach(name + '.json', {
        body: JSON.stringify({ record, samples }),
        contentType: 'application/json',
      })
      expect(result.roots).toBeGreaterThan(0)
      expect(result.slide).toBeLessThanOrEqual(0.004)
      if (id === 'H1') expect(result.moving).toBe(2)
      if (id === 'H8') expect(result.covered).toBeGreaterThan(0)
      if (id === 'H13') expect(result.maximum).toBe(0)
      expect(result.releases).toBe(id === 'H14' ? 5 : 0)
      if (id === 'H14') {
        expect(result.bytes).toBeGreaterThan(0)
        expect(result.listeners).toBeGreaterThan(0)
        expect(cycles).toEqual(Array(5).fill(cycles[0]))
      }
      if (capture) {
        const path = report.outputPath(name + (compare ? '-legacy-vs-new' : '') + '.mp4')
        const inputs = ['-framerate', String(fps), '-i', join(directory, '%04d.png')]
        if (compare) {
          await page.evaluate((item) => window.journey.start(item, true), id)
          for (let tick = 0; tick < log.length; tick += stride) {
            await page.evaluate((at) => window.journey.frame(at), tick)
            await page.screenshot({
              path: join(directory, 'legacy-' + String(tick / stride).padStart(4, '0') + '.png'),
            })
          }
          inputs.unshift('-framerate', String(fps), '-i', join(directory, 'legacy-%04d.png'))
        }
        execFileSync(process.env.FFMPEG ?? 'ffmpeg', [
          '-loglevel',
          'error',
          ...inputs,
          ...(compare
            ? ['-filter_complex', '[0:v][1:v]hstack=inputs=2,pad=ceil(iw/2)*2:ceil(ih/2)*2']
            : ['-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2']),
          '-pix_fmt',
          'yuv420p',
          '-metadata',
          'comment=' + JSON.stringify(record),
          path,
        ])
        await report.attach(name, { path, contentType: 'video/mp4' })
      }
    }
    /* oxlint-enable no-await-in-loop */
    await page.evaluate(() => window.journey.close())
    expect(errors).toEqual([])
  })
}
