import { chooseGalleryLanguage } from '../../camera/start.ts'
import { chromium3DLaunchOptions } from '../../../../scripts/chromium-3d.ts'
import { expect, test } from '@playwright/test'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import type { GalleryStage as Stage3D } from '../../camera/src/stage.ts'
import type { Targets } from '@automataframework/3d'
import {
  buildLooks,
  buildSectors,
  buildWorld,
  buildCamera,
  buildOrbit,
  buildProps,
  buildPhysics,
  buildPose,
  buildCapsule,
  buildTroupe,
  buildFigure,
  buildModern,
} from '../../../../scripts/preview.ts'

type Browser = typeof globalThis & {
  __automata3D: { stage: Stage3D }
  __automata: { state(): { game: object; tick: number } }
}
test.describe.configure({ timeout: 360000 })
test.use({
  browserName: 'chromium',
  hasTouch: true,
  deviceScaleFactor: 1,
  viewport: { width: 640, height: 540 },
  launchOptions: chromium3DLaunchOptions(),
})
const examples = {
  looks: buildLooks,
  sectors: buildSectors,
  world: buildWorld,
  camera: buildCamera,
  orbit: buildOrbit,
  props: buildProps,
  physics: buildPhysics,
  pose: buildPose,
  capsule: buildCapsule,
  troupe: buildTroupe,
  figure: buildFigure,
  modern: buildModern,
}
test.afterEach(() => {
  rmSync(test.info().outputPath('game'), { recursive: true, force: true })
})
function overlaps() {
  const boxes = Array.from(document.querySelectorAll('.touch .pad,.words-chip'), (element) => ({
    circle: element.matches('.pad'),
    text: element.textContent,
    box: element.getBoundingClientRect(),
  }))
  const hits = []
  for (const [index, a] of boxes.entries())
    for (const b of boxes.slice(index + 1)) {
      const x = a.box,
        y = b.box
      const dx = Math.abs(x.left + x.width / 2 - y.left - y.width / 2)
      const dy = Math.abs(x.top + x.height / 2 - y.top - y.height / 2)
      const overlap =
        a.circle && b.circle
          ? Math.hypot(dx, dy) + 0.5 < (x.width + y.width) / 2
          : dx < (x.width + y.width) / 2 && dy < (x.height + y.height) / 2
      if (overlap) hits.push([a.text, b.text])
    }
  return hits
}
for (const backend of ['webgl2', 'webgpu'])
  for (const [name, build] of Object.entries(examples))
    test(`RST-46 and RST-47 switch a running example by touch and keyboard in ${name} on ${backend}`, async ({
      page,
    }, info) => {
      page.setDefaultTimeout(60000)
      const folder = info.outputPath('game')
      await build(folder)
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        if (/validation error|invalid shader/i.test(message.text())) errors.push(message.text())
      })
      await page.route('http://localhost/**', (route) => {
        const file = new URL(route.request().url()).pathname.slice(1)
        return route.fulfill({ path: join(folder, file || 'index.html') })
      })
      if (backend === 'webgl2')
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
      await page.goto('http://localhost/?look=modern&touch')
      const button = (title: string | RegExp) => page.getByRole('button', { name: title, exact: true })
      await button(/^(Tap|Click) to try$/).tap()
      if (name === 'modern' || name === 'looks') await chooseGalleryLanguage(page)
      await button('Start').tap()
      await page.waitForFunction(() => (globalThis as Browser)['__automata'].state().tick > 1)
      const measure = (checkDay = false, requested?: 'vintage' | 'modern') =>
        page.evaluate(
          async ({ example, style }) => {
            const host = globalThis as Browser
            const { stage } = host['__automata3D']
            const { owner, colour, width, height } = await new Promise<Targets>((resolve) => {
              const draw = stage.draw
              stage.draw = (game, state) => {
                draw(game, state)
                if (style && stage.look3D().lighting !== (style === 'vintage' ? 'retro' : 'physical')) return
                stage.draw = draw
                resolve(stage.readTargets3D())
              }
            })
            const { game, tick } = host['__automata'].state()
            if (!owner.some((id) => id > 0)) throw Error('No visible scene')
            if (
              Object.keys(game).some((key) =>
                /^(look|look3D|preset|tier|exposure|history|grade|lighting|textures|filter|mood)$/i.test(key),
              )
            )
              throw Error('Rendering in game state')
            // The gallery wall, hall floor and market wall with its sign keep their built owner IDs.
            const surface = example === 'modern' ? 4 : example === 'sectors' ? 1 : example === 'world' ? 5 : 0
            if (example === 'world' || example === 'looks') {
              let skin = 0
              for (const [i, id] of owner.entries())
                if (id === 60001 && colour[4 * i]! > colour[4 * i + 2]! + 35) skin++
              if (skin < 100) throw Error('Missing warm figure tones')
            }
            if (surface) {
              let samples = 0,
                dark = 0,
                blue = 0,
                warm = 0
              for (const [i, id] of owner.entries()) {
                if (id !== surface) continue
                const red = colour[i * 4]!,
                  green = colour[i * 4 + 1]!,
                  ink = colour[i * 4 + 2]!
                samples++
                if (Math.max(red, green, ink) < 16) dark++
                if (ink > red + 25) blue++
                if (red > 35 && red > green + 10) warm++
              }
              if (samples < 100 || dark > samples * 0.005)
                throw Error(example + ' dark surface pixels ' + dark + '/' + samples)
              if (example === 'world' && blue < 20) throw Error('Missing waymark')
              if (example === 'modern' && warm < samples / 2) throw Error('Missing warm wood')
            }
            return {
              tick,
              backend: stage.rendererName3D(),
              size: Math.min(width, height),
              colour: colour.reduce((sum, value) => sum + value, 0),
              figures: new Set(owner.filter((id) => id === 60001 || id === 60002)).size,
            }
          },
          { example: checkDay ? name : '', style: requested },
        )
      const first = await measure(true)
      expect(first.backend).toBe(backend)
      expect(first.size).toBeGreaterThan(360)
      const toggle = button(name === 'sectors' ? 'Light' : 'Style')
      await expect(toggle).toBeVisible()
      expect(await page.evaluate(overlaps)).toEqual([])
      await toggle.tap()
      // Switching creates new render targets. The first read includes pipeline setup on SwiftShader.
      await expect.poll(async () => (await measure()).size, { timeout: 60000 }).toBe(360)
      expect(await page.evaluate(overlaps)).toEqual([])
      await page.keyboard.press(name === 'sectors' ? 'KeyB' : 'KeyL')
      await expect.poll(async () => (await measure()).size, { timeout: 60000 }).toBe(first.size)
      expect((await measure()).tick).toBeGreaterThan(first.tick)
      if (name === 'modern' || name === 'looks') {
        const mood = button(name === 'modern' ? 'Mood' : 'Sky')
        const snapshot = () =>
          page.evaluate(() => {
            const { game, entities } = window['__automata'].state()
            return { game, entities }
          })
        const before = await snapshot()
        await toggle.tap()
        const frames = { vintage: new Set<number>(), modern: new Set<number>() }
        async function checkSky(label: string, style: keyof typeof frames) {
          await expect(page.locator('.words-chip').filter({ hasText: /Mood:|Sky:/ })).toContainText(label, {
            timeout: 30000,
          })
          const frame = await measure(false, style)
          expect(frame.size).toBe(style === 'vintage' ? 360 : first.size)
          expect(frame.figures).toBe(name === 'looks' ? 2 : 1)
          expect(await snapshot()).toEqual(before)
          expect(await page.evaluate(overlaps)).toEqual([])
          frames[style].add(frame.colour)
        }
        async function compare(label: string, from: keyof typeof frames) {
          await checkSky(label, from)
          await toggle.tap()
          await checkSky(label, from === 'vintage' ? 'modern' : 'vintage')
          await mood.tap()
        }
        await compare('Day', 'vintage')
        await compare('Dusk', 'modern')
        await compare('Night', 'vintage')
        await compare('Rain', 'modern')
        await compare('Fog', 'vintage')
        expect(frames.vintage.size).toBe(5)
        expect(frames.modern.size).toBe(5)
      }
      await page.setViewportSize({ width: 360, height: 640 })
      await page.waitForFunction(() => {
        const canvas = document.querySelector('canvas')!
        return canvas.clientHeight > canvas.clientWidth
      })
      await measure(true)
      await expect(toggle).toBeVisible()
      if (name === 'props') {
        await expect(page.locator('.words-chip')).toHaveCount(2)
        await expect(button('Box')).toBeVisible()
      }
      expect(await page.evaluate(overlaps)).toEqual([])
      await toggle.tap()
      await expect.poll(async () => (await measure()).size, { timeout: 60000 }).toBe(360)
      expect(await page.evaluate(overlaps)).toEqual([])
      expect(errors).toEqual([])
    })
