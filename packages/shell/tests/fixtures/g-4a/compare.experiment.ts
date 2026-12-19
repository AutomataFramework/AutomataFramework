import { compare, foreignObject } from './measure.ts'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { changeFile, expect, open, ownCopy, screenIs, test } from '../../lib/fixture.ts'
import { setRoundSeconds } from '../../lib/test-game.ts'

const directory = process.env.G4A_OUTPUT ?? 'test-results/frames'
const scenes = [
  { name: 'portrait', language: 'es', textSize: 2, contrast: 2, width: 400, height: 844 },
  { name: 'landscape', language: 'en', textSize: 0, contrast: 1, width: 844, height: 424 },
  { name: 'english', language: 'en', textSize: 0, contrast: 1, width: 1280, height: 960 },
  { name: 'spanish', language: 'es', textSize: 2, contrast: 2, width: 1280, height: 1344 },
]
for (const scene of scenes)
  test.describe(scene.name, () => {
    const ratio = scene.width === 1280 ? 1 : 2
    test.use({ deviceScaleFactor: ratio, hasTouch: ratio === 2 })
    test('whole screen', async ({ page, served, browser, browserName }) => {
      const prefix = join(directory, browserName + '-' + scene.name)
      mkdirSync(directory, { recursive: true })
      const copy = await ownCopy(served.built)
      try {
        setRoundSeconds(copy.dir, 4)
        changeFile(copy.dir, 'screens/hud.json', (file) => ({
          ...file,
          items: [
            { type: 'text', shows: 'game.seconds', label: 'time', where: 'top-left' },
            { type: 'count', shows: 'game.seconds', of: 4, icon: 'star', label: 'stars', where: 'top' },
            { type: 'bar', shows: 'game.health', of: 100, label: 'stars', where: 'top-left' },
            { type: 'bar', shows: 'game.health', of: 100, label: 'stars', where: 'top-left', temporary: true },
          ],
        }))
        await page.setViewportSize({ width: scene.width, height: scene.height })
        await page.addInitScript(
          ({ language, textSize, contrast }) =>
            localStorage.setItem(
              'automata:test-game:settings',
              JSON.stringify({
                language,
                textSize,
                contrast,
                captions: true,
                graphics: 3,
                languagePicked: true,
                flashSeen: true,
                gpuNoted: true,
                hitFlash: true,
              }),
            ),
          scene,
        )
        page.on('pageerror', (error) => console.log(error.message))
        await open(page, copy.url, '?feedback')
        await page.evaluate(() => {
          window['__automata'].send('skip')
          window['__automata'].send('new-game')
        })
        await screenIs(page, 'lose')
        await page.evaluate(() => window['__automata'].send('watch-replay'))
        await expect(page.locator('.replay-bar')).toBeVisible()
        const { density, ...clip } = await page.evaluate(() => window.experiment.begin())
        expect(density).toBe(ratio)
        await page.evaluate(() => window.experiment.advance())
        async function measure(tick: number, capped = false) {
          const path = prefix + '-' + tick + (capped ? '-cap' : '')
          if (capped) await page.evaluate(() => document.documentElement.setAttribute('data-cap', ''))
          else expect(await page.evaluate(() => window.experiment.advance())).toBe(tick)
          await page.evaluate(() => document.fonts.ready.then(() => true))
          await Promise.all(
            [
              '.chip.text',
              '.chip.count',
              '.chip.bar',
              '.chip.temporary.warn',
              '.signpost',
              '.caption',
              ...(tick === 91 ? ['.hit-edge', '.hit-flash'] : []),
            ].map((selector) => expect(page.locator(selector)).toBeVisible()),
          )
          const before = await page.evaluate(() => window['__automata'].hash())
          const shot = await page.evaluate(() => window.experiment.save())
          expect([shot.tick, shot.viewer]).toEqual([tick, tick])
          const unchanged = await page.evaluate(() => {
            const label = document.querySelector('.hud .sr-only')!
            const old = label.textContent
            label.textContent = 'HIDDEN SENTINEL'
            const result = window.experiment.save().png
            label.textContent = old
            return result
          })
          expect(unchanged === shot.png).toBe(true)
          const screenshot = await page.screenshot({ clip, path: path + '-browser.png' })
          expect(await page.evaluate(() => window['__automata'].hash())).toBe(before)
          writeFileSync(path + '-paint.png', Buffer.from(shot.png.split(',')[1]!, 'base64'))
          const { diff, counts, regions } = await page.evaluate(compare, {
            paint: shot.png,
            browser: 'data:image/png;base64,' + screenshot.toString('base64'),
          })
          writeFileSync(path + '-diff.png', Buffer.from(diff.split(',')[1]!, 'base64'))
          const samples = await page.evaluate(() => window.experiment.sample())
          const summary = (key: 'total' | 'paint') => {
            const sorted = samples.map((item) => item[key]).toSorted((left, right) => left - right)
            return {
              mean: sorted.reduce((sum, value) => sum + value, 0) / sorted.length,
              p95: sorted[Math.ceil(0.95 * sorted.length) - 1],
            }
          }
          const metadata = await page.evaluate(() => ({
            label: document.querySelector('.chip.text')!.textContent,
            sr: document.querySelector('.hud .sr-only')!.textContent,
            flash: document.querySelector<HTMLElement>('.hit-flash')?.style.opacity,
            language: document.documentElement.lang,
            classes: document.querySelector('.automata-shell')!.className,
            tick: window['__automata'].state().tick,
          }))
          const result = {
            scene,
            capped,
            browserName,
            version: browser.version(),
            clip,
            density,
            tick,
            counts,
            paint: summary('paint'),
            total: summary('total'),
            metadata,
          }
          console.log(JSON.stringify(result))
          writeFileSync(path + '.json', JSON.stringify({ ...result, regions, samples }, null, 2))
        }
        await measure(90)
        await measure(91)
        if (browserName === 'webkit' && scene.width === 1280) await measure(91, true)
        if (browserName === 'webkit' && scene.name === 'english' && process.env.G4A_PROBE) {
          const probe = await page.evaluate(foreignObject)
          console.log(probe)
          writeFileSync(
            join(directory, 'foreign-object.json'),
            JSON.stringify({ version: browser.version(), ...probe }, null, 2),
          )
        }
      } finally {
        await copy.close()
      }
    })
  })
