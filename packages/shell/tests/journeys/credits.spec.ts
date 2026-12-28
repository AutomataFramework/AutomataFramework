import { changeFile, expect, padPress, padStandIn, screenIs, test } from '../lib/fixture.ts'
import { begin, pieces, send } from '../lib/game-pieces.ts'

for (const orientation of ['portrait', 'landscape'])
  for (const count of [0, 1, 12])
    test(`clip credits: ${count} lines in ${orientation}`, async ({ page, served }) => {
      const size = page.viewportSize()!
      const short = Math.min(size.width, size.height)
      const long = Math.max(size.width, size.height)
      await page.setViewportSize(
        orientation === 'portrait' ? { width: short, height: long } : { width: long, height: short },
      )
      const copy = await pieces(served.built)
      try {
        const lines = Array.from({ length: count }, (_, index) =>
          index === 0
            ? 'مجموعة حركات المشي والركض من فريق الرسوم المتحركة للمشاهد الخارجية والداخلية لعام ٢٠٢٦'
            : 'Test walk, 2026 / ' +
              index +
              ' / ' +
              'Animation and motion capture for the walking sequence. '.repeat(3).trim(),
        )
        changeFile(copy.dir, 'automata.json', (file) => ({
          ...file,
          direction: { en: 'rtl' },
          ...(count && { attributions: lines }),
        }))
        await padStandIn(page)
        await begin(page, copy.url, { language: 'en', motion: 2 })
        await send(page, 'win')
        await send(page, 'credits')
        await page.clock.runFor(640)
        await page.clock.resume()
        await screenIs(page, 'credits')
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
        const list = page.locator('.screen .items')
        await expect(list.locator('.credit span')).toHaveText(['The test', 'Nobody', 'Automata'])
        const heading = list.getByRole('heading', { name: 'Attributions' })
        await expect(heading).toHaveCount(count ? 1 : 0)
        const entries = list.locator('.attribution')
        await expect(entries).toHaveCount(count)
        if (count) await expect(entries).toHaveText(lines)
        const back = page.locator('.screen .back')
        await back.focus()
        await padPress(page, 13)
        if (count) {
          await expect(entries.first()).toBeFocused()
          await expect(entries.first()).toHaveCSS('direction', 'rtl')
          await expect(list.locator('.credit + h2')).toHaveText('Attributions')
          expect(
            await entries.first().evaluate((node) => {
              const range = document.createRange()
              range.selectNodeContents(node)
              return new Set([...range.getClientRects()].map((rect) => rect.top)).size
            }),
          ).toBeGreaterThan(1)
          for (let index = 1; index < count; index++) {
            // oxlint-disable-next-line no-await-in-loop -- each d-pad press advances from the last focused line
            await padPress(page, 13)
            // oxlint-disable-next-line no-await-in-loop
            await expect(entries.nth(index)).toBeFocused()
          }
          await expect(entries.last()).toBeInViewport()
          if (count === 12) expect(await list.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
          await padPress(page, 13)
        }
        await expect(back).toBeFocused()
        expect(await list.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1)
        await padPress(page, 1)
        await screenIs(page, 'win')
      } finally {
        await copy.close()
      }
    })

test('rolling credits hold the imported walk line in focus until the player moves on', async ({ page, served }) => {
  const copy = await pieces(served.built)
  try {
    changeFile(copy.dir, 'automata.json', (file) => ({ ...file, attributions: ['Test walk, 2026'] }))
    await begin(page, copy.url)
    await send(page, 'win')
    await send(page, 'credits')
    await page.clock.runFor(640)
    await page.evaluate(() => document.getAnimations().forEach((move) => move.finish()))
    await page.locator('.screen .back').focus()
    await page.keyboard.press('ArrowDown')
    await page.clock.runFor(64)
    const line = page.locator('.credits-roll .attribution')
    await expect(line).toHaveText('Test walk, 2026')
    await expect(line).toBeFocused()
    await expect(line).toBeInViewport()
    const held = await line.boundingBox()
    await page.clock.runFor(1000)
    expect(await line.boundingBox()).toEqual(held)
    await page.keyboard.press('ArrowDown')
    await page.clock.runFor(320)
    await expect(page.locator('.screen .back')).toBeFocused()
    expect((await line.boundingBox())!.y).toBeLessThan(held!.y)
  } finally {
    await copy.close()
  }
})
