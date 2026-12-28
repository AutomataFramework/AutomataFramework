import { expect, test, type Page } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { buildFigure, buildWorld } from '../../../../scripts/preview.ts'
import { renderLaunchOptions } from '../../../../scripts/chromium-3d.ts'
import { memory, type Browser } from './memory.ts'

test.use({
  launchOptions: async ({ browserName }, use) => use(browserName === 'chromium' ? renderLaunchOptions() : {}),
})
test.describe.configure({ timeout: 600000 })
let folder: string
test.beforeAll(async () => {
  folder = test.info().outputPath('games')
  await buildFigure(join(folder, 'figure'))
  await buildWorld(join(folder, 'world'))
})

async function open(page: Page, game: 'world' | 'figure', query: string, graphics: 'low' | 'medium' = 'low') {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.route('http://localhost/' + game + '/**', (route) => {
    const path = new URL(route.request().url()).pathname.slice(game.length + 2)
    return route.fulfill({ path: join(folder, game, path || 'index.html') })
  })
  await page.addInitScript('window.sample = ' + memory.toString())
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: 'automata:' + game + ':settings',
    value: JSON.stringify({ graphics }),
  })
  await page.goto('http://localhost/' + game + '/?' + query)
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  await button(/^(Tap|Click) to try$/).press('Enter', { timeout: 60000 })
  await button('Start').press('Enter', { timeout: 60000 })
  await page.waitForFunction(() => (globalThis as Browser)['__automata3D']?.stage.trace3D().length)
  expect(await page.evaluate(() => (globalThis as Browser)['__automata3D'].stage.quality3D())).toBe(
    graphics === 'low' ? 1 : 2,
  )
  return errors
}

for (const api of ['webgpu', 'webgl2'])
  test('sustained live figures on ' + api, async ({ page }) => {
    if (api === 'webgl2') await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
    const errors = await open(page, 'figure', 'surface=compare')
    const results = await page.evaluate(async () => {
      const {
        __automata3D: { stage, redraw },
        sample,
      } = globalThis as Browser
      stage.fit(256, 144)
      const samples = []
      for (const look of ['vintage', 'modern', 'plain']) {
        stage.look(look)
        for (let frame = 0; frame < 20; frame++) redraw()
        const before = sample()
        for (let frame = 20; frame < 200; frame++) redraw()
        samples.push({ look, before, after: sample() })
        // Drain submitted work before replacing the graph.
        // oxlint-disable-next-line no-await-in-loop
        await stage.readScreen3D()
      }
      const backend = stage.rendererName3D()
      stage.release()
      return { api: backend, samples, released: sample() }
    })
    await test.info().attach('memory', { body: JSON.stringify(results), contentType: 'application/json' })
    expect(results.api).toBe(api)
    for (const { look, before, after } of results.samples) {
      expect(before.materials).toBeGreaterThan(0)
      expect(after, look).toEqual(before)
    }
    expect(results.released.objects).toBe(0)
    expect(results.released.bytes).toBe(0)
    expect(errors).toEqual([])
  })

const profiles = [
  ['phone-portrait', 390, 844, 3],
  ['phone-landscape', 844, 390, 3],
  ['tablet-portrait', 810, 1080, 2],
  ['tablet-portrait', 810, 1080, 2, 'medium'],
  ['tablet-landscape', 1080, 810, 2],
  ['desktop', 1280, 720, 1],
  ['desktop-portrait', 720, 1280, 1],
] as const

async function interact(page: Page, game: 'figure' | 'world') {
  if (game === 'figure') {
    await page.keyboard.press('KeyR')
    await expect(page.getByRole('group', { name: 'View: Three-quarter' })).toBeVisible()
    await page.keyboard.press('KeyV')
    await expect(page.getByRole('group', { name: 'Surface: Splats' })).toBeVisible()
    return
  }
  const canvas = page.locator('canvas').first()
  const pointer = (type: string, clientX: number) =>
    canvas.dispatchEvent(type, {
      pointerType: 'touch',
      pointerId: 5,
      clientX,
      clientY: 150,
    })
  await pointer('pointerdown', 80)
  await pointer('pointermove', 150)
  await pointer('pointerup', 150)
  await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].yaw() !== 0)
  await page.keyboard.press('KeyW')
  await page.waitForFunction(() => (globalThis as Browser)['__automata3D'].position().x > 3.5)
}

async function play(look: string) {
  const {
    __automata3D: { stage },
    sample,
  } = globalThis as Browser
  stage.look(look)
  const { render } = stage.views.owner.renderer.info
  let previous = render.calls
  let before: ReturnType<typeof sample> | undefined
  let frames = 0
  while (frames < 24) {
    // Count actual graph draws, even when the shell skips a display refresh.
    // oxlint-disable-next-line no-await-in-loop
    await new Promise(requestAnimationFrame)
    if (render.calls === previous) continue
    previous = render.calls
    if (++frames === 8) before = sample()
  }
  const after = sample()
  const screen = await stage.readScreen3D()
  const visible = screen.some((value, index) => index % 4 !== 3 && value !== screen[index % 4])
  return {
    look: stage.looks!.current(),
    quality: stage.quality3D(),
    api: stage.rendererName3D(),
    lowered: stage.lowered(),
    before,
    after,
    visible,
  }
}

for (const [profile, width, height, deviceScaleFactor, graphics = 'low'] of profiles) {
  test.describe(graphics === 'medium' ? profile + ' medium' : profile, () => {
    const mobile = !profile.startsWith('desktop')
    test.use({ viewport: { width, height }, deviceScaleFactor, hasTouch: mobile, isMobile: mobile })
    for (const game of ['world', 'figure'] as const)
      test('sustained play in ' + game, async ({ page }, info) => {
        // Finish the initial mesh-to-splat change before measuring either Vintage graph.
        const webgl = info.project.name === 'webkit-webgl2'
        if (webgl) await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
        const errors = await open(
          page,
          game,
          game === 'figure' ? 'look=plain&pair=bare&surface=mesh' : 'look=plain',
          graphics,
        )
        await interact(page, game)
        const samples = []
        for (const look of ['vintage', 'modern', 'plain', 'vintage', 'modern']) {
          // oxlint-disable-next-line no-await-in-loop -- each switch replaces the previous graph
          const result = await page.evaluate(play, look)
          if (webgl) expect(result.api).toBe('webgl2')
          if (info.project.name === 'webkit-3d') expect(result.api).toBe('webgpu')
          expect(result.look).toBe(look)
          expect(result.quality).toBe(graphics === 'low' ? 1 : 2)
          if (graphics === 'medium' && look === 'modern' && result.api === 'webgl2')
            expect(result.lowered).toContainEqual(expect.objectContaining({ pass: 'shadowCascades', from: 2, to: 1 }))
          expect(result.visible).toBe(true)
          expect(result.after.objects).toBeGreaterThan(0)
          expect(result.after).toEqual(result.before)
          samples.push(result.after)
        }
        expect(samples[3]).toEqual(samples[0])
        expect(samples[4]).toEqual(samples[1])
        const path = info.outputPath('memory.json')
        await writeFile(path, JSON.stringify(samples))
        await info.attach('memory', { path, contentType: 'application/json' })
        await expect(page.getByText('Something went wrong', { exact: false })).toHaveCount(0)
        expect(errors).toEqual([])
        await page.screenshot({ path: info.outputPath(game + '-' + profile + '.png'), timeout: 60000 })
      })
  })
}
