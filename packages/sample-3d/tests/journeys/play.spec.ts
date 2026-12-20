import { test, expect, type Page } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildSample } from '../../../../scripts/preview.ts'
import { serve } from '../../../shell/tests/lib/test-game.ts'
import { open, screenIs } from '../../../shell/tests/lib/fixture.ts'

let root: string
let server: Awaited<ReturnType<typeof serve>>
test.beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'play-'))
  await buildSample(root)
  server = await serve(root)
})
test.afterAll(async () => {
  await server?.close()
  if (root) rmSync(root, { recursive: true, force: true })
})
async function start(page: Page, language = 'en', textSize = 0, mute = true) {
  await page.addInitScript(
    (settings) => localStorage.setItem('automata:lantern-yard:settings', JSON.stringify(settings)),
    { language, languagePicked: true, textSize, mute, soundMarks: true, readableFont: textSize === 2 },
  )
  await open(page, server.url + 'sample-3d/')
  await screenIs(page, 'menu')
  await page.getByRole('button', { name: language === 'en' ? 'New game' : 'Juego nuevo', exact: true }).click()
  await screenIs(page, 'play')
  await page.waitForFunction(() => window['__automata'].state().tick > 5)
}
const shot = async (page: Page, name: string) =>
  page.screenshot({ path: join(process.env['YARD_SHOTS'] ?? test.info().outputDir, name + '.png'), scale: 'css' })
const steps = '.sound-mark[data-kind="steps"]'
test('G3D-22 and G3D-23 reach dawn muted', async ({ page }, info) => {
  test.setTimeout(150000)
  await start(page)
  expect(await page.evaluate(() => window['__automata'].gain('master'))).toBe(0)
  await expect(page.locator(steps).first()).toBeVisible()
  await expect(page.locator('.action-hints .marker.lit')).toBeVisible()
  await expect(page.locator('.goal-mark').first()).toBeVisible()
  await shot(page, info.project.name)
  if (info.project.name === 'computer') {
    await page.keyboard.down('e')
    await page.keyboard.down('w')
  } else {
    const controls = page.locator('button.pad.stick,button.pad[aria-label="Act"]')
    await expect(controls).toHaveCount(2)
    const points = await controls.evaluateAll((nodes) =>
      nodes.map((node, id) => {
        const box = node.getBoundingClientRect()
        return {
          x: box.left + box.width / 2,
          y: box.top + box.height * (node.classList.contains('stick') ? 0.05 : 0.5),
          id: id + 1,
        }
      }),
    )
    if (info.project.use.browserName === 'chromium') {
      const session = await page.context().newCDPSession(page)
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points })
    } else {
      await controls.evaluateAll(
        (nodes, contacts) =>
          nodes.forEach((node, index) => {
            const point = contacts[index]!
            // WebKit has no multi-contact Playwright driver. Synthetic contacts cannot take native capture.
            Object.defineProperty(node, 'setPointerCapture', { value: () => {} })
            node.dispatchEvent(
              new PointerEvent('pointerdown', {
                pointerType: 'touch',
                pointerId: point.id,
                clientX: point.x,
                clientY: point.y,
                bubbles: true,
              }),
            )
          }),
        points,
      )
    }
  }
  await Promise.all(
    ['Quay', 'Hall', 'Yard'].map((place) => {
      // Each named hint and its flag must coexist as the keeper approaches.
      return page.waitForFunction(
        (name) =>
          document.querySelector('.action-hints .bar[aria-label="' + name + '"] .label')?.textContent === 'Light it' &&
          document.querySelector('.goal-mark') !== null,
        place,
        { timeout: 35000 },
      )
    }),
  )
  await page.waitForFunction(
    () => {
      const { levels } = window['__automata'].state().game as unknown as { levels: { now: string; change: unknown } }
      return levels.now === 'roof' && !levels.change
    },
    undefined,
    { timeout: 60000 },
  )
  await shot(page, info.project.name + '-roof')
  await page.waitForFunction(() => window['__automata'].screen() === 'win', undefined, { timeout: 110000 })
  expect(await page.evaluate(() => window['__automata'].state().tick)).toBeLessThan(18000)
  await shot(page, info.project.name + '-win')
})

test('G3D-21 the steps and their mark are left of the camera', async ({ page }) => {
  await page.addInitScript(() => {
    const create = AudioContext.prototype.createStereoPanner
    AudioContext.prototype.createStereoPanner = function () {
      const output = create.call(this)
      const split = this.createChannelSplitter(2)
      output.connect(split)
      const meters = [0, 1].map((channel) => {
        const meter = this.createAnalyser()
        split.connect(meter, channel)
        return meter
      })
      const samples = new Float32Array(2048)
      function measure() {
        const [left, right] = meters.map((meter) => {
          meter.getFloatTimeDomainData(samples)
          return samples.reduce((sum, value) => sum + value * value, 0)
        })
        if (left! + right! > 0) document.body.dataset['balance'] = String(left! - right!)
        else requestAnimationFrame(measure)
      }
      requestAnimationFrame(measure)
      return output
    }
  })
  await start(page, 'en', 0, false)
  const mark = page.locator(steps).first()
  await expect(mark).toBeVisible()
  await expect.poll(() => page.evaluate(() => Number(document.body.dataset['balance']))).toBeGreaterThan(0)
  expect(
    await mark.evaluate((node) => {
      const box = node.getBoundingClientRect()
      return box.left + box.width / 2 < innerWidth / 2
    }),
  ).toBe(true)
})

for (const language of ['en', 'es'])
  for (const textSize of [0, 2]) {
    test('G3D-24 whole HUD and hint ' + language + ' ' + textSize, async ({ page }, info) => {
      await page.setViewportSize({ width: 640, height: 360 })
      await start(page, language, textSize)
      await page.evaluate(async () => {
        await document.fonts.ready
      })
      if (textSize === 2) {
        await expect(page.locator('.hud .chip.text')).toHaveCSS('font-family', /^.?OpenDyslexic/)
        await expect(page.locator('.action-hints .bar .label')).toHaveCSS('font-family', /^.?OpenDyslexic/)
      }
      await expect(page.locator('.hud .top-left')).toContainText(language === 'en' ? 'Lanterns' : 'Faroles')
      await expect(page.locator('.action-hints .bar .label')).toHaveText(language === 'en' ? 'Light it' : 'Luz')
      await expect(page.locator(steps).first()).toBeVisible()
      const clipped = await page.locator('.hud .top-left,.action-hints .bar').evaluateAll((nodes) => {
        const failures: string[] = []
        for (const node of nodes) {
          const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
          while (walker.nextNode()) {
            const text = walker.currentNode
            for (const word of text.textContent!.matchAll(/\S+/g)) {
              const range = document.createRange()
              range.setStart(text, word.index)
              range.setEnd(text, word.index + word[0].length)
              const box = range.getBoundingClientRect()
              if (
                range.getClientRects().length !== 1 ||
                box.left < 0 ||
                box.right > innerWidth ||
                box.top < 0 ||
                box.bottom > innerHeight
              )
                failures.push(word[0])
              for (let part = text.parentElement; part && part !== document.body; part = part.parentElement) {
                const bounds = part.getBoundingClientRect()
                const style = getComputedStyle(part)
                if (style.overflowX !== 'visible' && (box.left < bounds.left - 1 || box.right > bounds.right + 1))
                  failures.push(
                    word[0] + ' ' + part.tagName + ' ' + part.className + ' ' + bounds.width + ' ' + bounds.height,
                  )
                if (style.overflowY !== 'visible' && (box.top < bounds.top - 1 || box.bottom > bounds.bottom + 1))
                  failures.push(
                    word[0] + ' ' + part.tagName + ' ' + part.className + ' ' + bounds.width + ' ' + bounds.height,
                  )
              }
            }
          }
        }
        return failures
      })
      await shot(page, info.project.name + '-' + language + '-' + textSize)
      expect(clipped).toEqual([])
    })
  }
