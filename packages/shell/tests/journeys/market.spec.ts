import { test, expect, framed, open, frames, padStandIn, padPress, screenIs } from '../lib/fixture.ts'
import { addMarket } from '../lib/market.ts'
import { keep } from '../lib/notice-page.ts'
import { tick } from '../lib/game-pieces.ts'
import { checkSelectContrast, painted } from '../lib/select-contrast.ts'

for (const language of ['en', 'es']) {
  test(`B41–B45, B68, B77 and B80 · Skills, Stats and trading in ${language}`, async ({ page, served }, info) => {
    const copy = await framed(served.built, {})
    try {
      addMarket(copy.dir)
      const large = language === 'es'
      await keep(page, large ? { language, textSize: 2, contrast: 2, readableFont: true } : { language })
      await padStandIn(page)
      await open(page, copy.url, '?market&touch')
      const screen = page.locator('.game-screen')
      const rows = screen.locator('[data-pack] section button')
      const close = async () => {
        await screen.locator('[data-tab-bar] > button').last().click()
        await expect(screen).toHaveCount(0)
      }
      async function shots(name: string) {
        await expect(rows.first()).toBeVisible()
        await expect(
          page.locator('.touch .pad:visible,.action-hints .act:visible,[data-part=interact]:visible'),
        ).toHaveCount(0)
        const original = page.viewportSize()!
        async function shoot(width: number, height: number) {
          await page.setViewportSize({ width, height })
          await page.evaluate(() => document.fonts.ready)
          await frames(page, 4)
          expect(
            await screen.locator('button').evaluateAll((buttons) =>
              buttons
                .filter((button) => {
                  const box = button.getBoundingClientRect()
                  return box.width < 44 || box.height < 44 || button.closest('[inert]')
                })
                .map((button) => button.outerHTML),
            ),
          ).toEqual([])
          if (name === 'shop') {
            await expect(screen.locator('[data-part=menu-close]')).toBeInViewport({ ratio: 1 })
            const actions = await screen.locator('[data-part=purse] nav button').all()
            await Promise.all(actions.map((button) => expect(button).toBeInViewport({ ratio: 1 })))
          }
          if (name.startsWith('skills')) {
            const tracks = await rows.first().evaluate((button) => {
              const canvas = button.closest('section')!
              const box = canvas.getBoundingClientRect()
              const gutters = [...canvas.parentElement!.querySelectorAll('i')].map((track) =>
                track.getBoundingClientRect(),
              )
              return [
                canvas.scrollWidth <= canvas.clientWidth ||
                  gutters.some((bar) => bar.top > box.bottom && bar.width === box.width),
                canvas.scrollHeight <= canvas.clientHeight ||
                  gutters.some((bar) => bar.left > box.right && bar.height === box.height),
              ]
            })
            expect(tracks).toEqual([true, true])
            const visible = await rows.evaluateAll((buttons) =>
              buttons.map((button) => {
                const clip = button.closest('section')!.getBoundingClientRect()
                const parts = [button, ...button.querySelectorAll('small,b')].map((part) =>
                  part.getBoundingClientRect(),
                )
                if (!parts.some((box) => box.right > clip.left && box.left < clip.right)) return 'outside'
                return parts.every((box) => box.left >= clip.left && box.right <= clip.right) ? 'whole' : 'cut'
              }),
            )
            expect(visible).not.toContain('cut')
            expect(visible.filter((state) => state === 'whole')).toHaveLength(
              width >= 810 || (width === 640 && !large) ? 6 : 4,
            )
          }
          if (height <= 212) {
            if (name.startsWith('skills')) {
              const room = await rows.first().evaluate((button) => {
                const clip = button.closest('section')!.getBoundingClientRect(),
                  box = button.getBoundingClientRect()
                return Math.min(
                  box.left - clip.left,
                  box.top - clip.top,
                  clip.bottom - box.bottom,
                  clip.right - box.right,
                )
              })
              expect(room).toBeGreaterThanOrEqual(10)
              expect(
                await screen.locator('article button').evaluate((button) => button.scrollWidth - button.clientWidth),
              ).toBe(0)
            } else {
              const visible = await rows.evaluateAll((buttons) =>
                buttons
                  .map((button) => {
                    const clip = button.parentElement!.getBoundingClientRect(),
                      box = button.getBoundingClientRect()
                    return Math.max(0, Math.min(clip.bottom, box.bottom) - Math.max(clip.top, box.top)) / box.height
                  })
                  .filter((amount) => amount > 0),
              )
              expect(visible.length).toBeGreaterThan(0)
              expect(visible.every((amount) => amount === 1)).toBe(true)
              await expect(screen.getByRole('img', { name: /^(Row|Fila) / })).toBeVisible()
            }
          }
          const file = name + '-' + width + 'x' + height + '-' + (large ? 'es-t2-most-dyslexia' : 'en-normal') + '.png'
          await page.screenshot({
            path: process.env['MARKET_SHOTS'] ? process.env['MARKET_SHOTS'] + '/' + file : info.outputPath(file),
            scale: 'css',
          })
        }
        await shoot(original.width, original.height)
        if (info.project.name === 'computer') {
          await shoot(640, 183)
          await shoot(640, 212)
          if (!name.startsWith('skills')) {
            const list = screen.locator('[data-pack] section > div').first()
            await page.evaluate(() => Object.assign(navigator.getGamepads()[0]!.axes, { 3: 1 }))
            try {
              await expect.poll(() => list.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
            } finally {
              await page.evaluate(() => Object.assign(navigator.getGamepads()[0]!.axes, { 3: 0 }))
            }
            await list.evaluate((node) => (node.scrollTop = 0))
          }
          await page.setViewportSize(original)
          await frames(page)
        }
        if (!large) {
          await checkSelectContrast(rows.first())
          const shell = page.locator('.automata-shell')
          await shell.evaluate((node) => node.classList.add('contrast-1'))
          try {
            expect(await painted(rows.first())).toBeGreaterThanOrEqual(4.5)
          } finally {
            await shell.evaluate((node) => node.classList.remove('contrast-1'))
          }
        }
      }
      await expect(page.locator('[data-part=interact]')).toBeVisible()
      await page.locator('[data-action=menu]').click()
      await shots('skills')
      await page.keyboard.press(']')
      await expect(screen).toContainText(large ? 'Logro oculto' : 'Hidden achievement')
      await shots('stats')
      await page.keyboard.press('[')
      const unlock = screen.locator('article button')
      if (info.project.use.hasTouch) await unlock.tap()
      else {
        await expect(rows.first()).toBeFocused()
        await page.keyboard.press('ArrowDown')
        await expect(rows.nth(1)).toBeFocused()
        await padPress(page, 12)
        await expect(rows.first()).toBeFocused()
        await padPress(page, 0)
        await expect(unlock).toBeFocused()
        await page.keyboard.press('Enter')
      }
      await expect(unlock).toHaveText(large ? 'Desbloqueado' : 'Unlocked')
      await expect(screen).toContainText(/★.*0/)
      await expect(rows.first()).toHaveAccessibleName(/Unlocked|Desbloqueado/)
      await shots('skills-unlocked')
      await padPress(page, 5)
      await expect(screen).toContainText(large ? 'Aprendiz veloz' : 'Quick study')
      await close()
      await page.keyboard.press('f')
      await expect(rows.first()).toHaveAttribute('aria-disabled', 'true')
      await close()
      await page.keyboard.press('e')
      await shots('shop')
      const before = await tick(page)
      const blocked = rows.nth(1)
      await blocked.focus()
      await expect(blocked).toBeFocused()
      await expect(blocked).toHaveAccessibleName(/Not enough|Te faltan/)
      for (const amount of [12, 10, 8]) {
        // oxlint-disable-next-line no-await-in-loop
        await test.step(String(amount), async () => {
          await rows.first().click()
          await expect(screen.locator('header')).toContainText(String(amount))
          expect(await tick(page)).toBe(before)
        })
      }
      await close()
      await page.keyboard.press('f')
      await shots('crafting')
      await expect(rows.first()).toHaveAttribute('aria-disabled', 'false')
      await rows.first().click()
      await expect(rows.first()).toContainText('2 / 1')
      await close()
      await page.keyboard.press('e')
      await expect(rows.first()).toBeVisible()
      if (info.project.name === 'small-phone') await screen.locator('nav button').last().tap()
      await screen.locator('[data-pack] main').last().locator('button').first().click()
      await expect(screen.locator('header')).toContainText('9')
      await close()
      if (!large) {
        await page.evaluate(() =>
          window['__automata'].feedRuns([
            [95, [{ down: ['pointer'], sticks: { pointer: [300, 160] } }]],
            [60, [{ down: ['pointer'], sticks: { pointer: [420, 250] } }]],
            [400, [{ down: ['pointer'], sticks: { pointer: [520, 90] } }]],
          ]),
        )
        await screenIs(page, 'win')
        const hash = await page.evaluate(() => window['__automata'].hash())
        await page.evaluate(() => {
          new MutationObserver(() => {
            if (document.querySelector('.game-screen')) document.body.dataset['reopened'] = 'yes'
          }).observe(document.body, { childList: true, subtree: true })
        })
        await page.getByRole('button', { name: 'Watch the replay' }).click()
        await expect(page.locator('.replay-bar')).toBeVisible()
        await expect
          .poll(
            () =>
              page.evaluate(
                () => (window['__automata'] as unknown as { replay(): { same: boolean } | null }).replay()?.same,
              ),
            { timeout: 20000 },
          )
          .toBe(true)
        await expect(screen).toHaveCount(0)
        await expect(page.locator('body')).not.toHaveAttribute('data-reopened', 'yes')
        expect(await page.evaluate(() => window['__automata'].hash())).toBe(hash)
      }
    } finally {
      await copy.close()
    }
  })
}
