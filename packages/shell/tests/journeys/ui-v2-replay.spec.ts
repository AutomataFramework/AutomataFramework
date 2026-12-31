import type { Page } from '@playwright/test'
import { uiGame } from '../fixtures/ui-v2/game.ts'
import { contrast } from '../lib/audit/contrast.ts'
import { compareThemes, layoutBoxes } from '../lib/audit/layout-boxes.ts'
import { prepareScene, replayScenes, type ReplayScene } from '../lib/audit/scenes.ts'
import { auditReplay } from '../lib/audit/replay.ts'
import { expect, frames, open, screenIs, test } from '../lib/fixture.ts'
import { shellWords } from '../lib/six-languages.ts'
import { setRoundSeconds } from '../lib/test-game.ts'

async function buildReplay(phone: boolean) {
  const game = await uiGame(phone, undefined, true)
  setRoundSeconds(game.built, 5)
  return game
}

async function watch(page: Page, url: string, scene: ReplayScene) {
  await prepareScene(page, scene)
  if (scene.state === 'playing') await page.clock.install()
  await open(page, url, '&replay')
  await screenIs(page, 'play')
  await page.evaluate(() => window['__automata'].feedRuns([[310, [{ down: [], sticks: {} }]]]))
  await screenIs(page, 'lose')
  await page.evaluate(() => window['__automata'].send('watch-replay'))
  await expect(page.locator('.film-video')).toBeVisible()
  if (scene.frame !== 'desk') {
    await page.locator('canvas').dispatchEvent('pointerdown', { pointerType: 'touch' })
    await page.locator('canvas').dispatchEvent('pointerup', { pointerType: 'touch' })
    await expect(page.locator('.automata-controls-banner')).toHaveAttribute('data-slide', 'touch')
  }
  await frames(page, 4)
  if (scene.state === 'saving') {
    await page.locator('.film-video').dispatchEvent('click')
    await expect(page.locator('.made')).toHaveAttribute('aria-valuenow', '180', { timeout: 20000 })
    return
  }
  if (scene.state === 'playing') await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 500))
  const track = (await page.locator('.replay-bar .track').boundingBox())!
  const position = track.x + track.width * (scene.state === 'playing' ? 0.55 : 1)
  if (scene.frame === 'desk') await page.mouse.click(position, track.y)
  else await page.touchscreen.tap(Math.round(position), track.y)
  const words = shellWords(scene.stress ? 'es' : 'en')
  await expect(page.locator('.replay-bar .play')).toHaveAccessibleName(
    scene.state === 'playing' ? words.pauseReplay! : words.watchAgain!,
  )
  await expect(page.locator('.replay-bar .dot')).toHaveCount(3)
}

for (const phone of [true, false]) {
  test(
    'replay controls, checkpoints and saving stay clear across themes on ' + (phone ? 'phones' : 'desktop'),
    async ({ browser }, info) => {
      test.setTimeout(240000)
      const game = await buildReplay(phone)
      try {
        // oxlint-disable no-await-in-loop -- each scene owns one game session and changes its theme in place
        for (const scene of replayScenes.filter(({ frame }) => (frame !== 'desk') === phone)) {
          const page = await browser.newPage({ deviceScaleFactor: 2, hasTouch: phone })
          try {
            await watch(page, game.hudUrl, scene)
            const snapshot = async (theme: string) => {
              await page.locator('.automata-shell').evaluate((shell, style) => {
                shell.dataset['theme'] = style
              }, theme)
              const label = [
                scene.frame,
                scene.state,
                scene.stress ? 'stress' : scene.zeroInsets ? 'zero' : (scene.contrast ?? 0),
                theme,
              ].join('-')
              await page.screenshot({ path: info.outputPath(label + '.png'), scale: 'css' })
              expect(await auditReplay(page, scene), label).toEqual([])
              const paint = await contrast(page, '.automata-shell', '[data-part=system-bar] svg, .replay-bar .play svg')
              expect(paint.lowContrast, label).toEqual([])
              expect(paint.runs.length, label).toBeGreaterThanOrEqual(scene.state === 'saving' ? 7 : 8)
              expect(paint.symbols, label).toHaveLength(scene.state === 'saving' ? 0 : 6)
              return layoutBoxes(page)
            }
            const base = await snapshot('base')
            const modern = await snapshot('modern')
            const retro = await snapshot('retro')
            expect(compareThemes({ base, modern, retro }), JSON.stringify(scene)).toEqual({
              baseModern: 0,
              baseRetro: 0,
              modernRetro: 0,
            })
            if (scene.state === 'saving') {
              const stop = page.locator('.stop')
              if (phone) await stop.tap()
              else await stop.click()
              await expect(page.locator('.film-video')).toBeVisible()
            }
          } finally {
            await page.close()
          }
        }
        // oxlint-enable no-await-in-loop
      } finally {
        await game.close()
      }
    },
  )
}
