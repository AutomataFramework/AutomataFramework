import { test, expect, frames, players, screenIs, reopened } from '../lib/fixture.ts'
import { localGame, pad, stationary } from '../lib/local-game.ts'
import { send } from '../lib/notice-page.ts'
import { closeSix } from '../lib/six-languages.ts'
test.afterAll(closeSix)
test('Controls refuse another player’s key and keep a new key with its set', async ({ page }) => {
  const game = await localGame(page)
  try {
    await send(page, 'new-game')
    await page.keyboard.press('f')
    await page.keyboard.press('Space')
    await page.keyboard.press('f')
    await screenIs(page, 'play')
    await page.keyboard.press('f')
    await expect(page.locator('.slide[aria-current=true]')).toContainText('Keys 2')
    await send(page, 'pause')
    await send(page, 'settings')
    await send(page, 'controls')
    await page.locator('.heading').nth(1).click()
    const steady = await stationary(page)
    const cap = page.locator('button.key').first()
    await cap.click()
    await page.keyboard.press('Space')
    await expect(page.locator('.controls-status')).toHaveText("That key is Player 1's.")
    await steady()
    await cap.click()
    await page.keyboard.press('g')
    await page.locator('.heading').first().click()
    await page.getByRole('button', { name: 'Put the controls back' }).click()
    await send(page, 'back')
    await send(page, 'back')
    await send(page, 'resume')
    await page.keyboard.down('g')
    await expect.poll(async () => (await players(page))[1]?.jumping).toBeGreaterThan(1)
    await page.keyboard.up('g')
    expect((await players(page))[0]?.jumping).toBe(0)
    await page.reload()
    await reopened(page)
    await send(page, 'skip')
    await send(page, 'new-game')
    await page.keyboard.press('g')
    await expect(page.locator('.place').nth(1)).toContainText('Keys 2')
  } finally {
    await game.close()
  }
})

test('Seated pad movement stays read-only and multiplayer buttons show keyboard focus', async ({ page }) => {
  const game = await localGame(page)
  async function ring(selector: string) {
    const button = page.locator(selector).first()
    await page.keyboard.press('Tab')
    await button.focus()
    const path = button.locator(':scope > .shape .ring')
    if (await path.count()) {
      const focus = await button.evaluate((element) => {
        const probe = document.createElement('span')
        probe.style.color = 'var(--focus)'
        element.append(probe)
        const colour = getComputedStyle(probe).color
        probe.remove()
        return colour
      })
      expect(focus).toMatch(/^rgb\(/)
      await expect(path).toBeVisible()
      await expect(path).toHaveCSS('stroke', focus)
      await expect(path).toHaveCSS('stroke-opacity', '1')
      await expect(path).toHaveCSS('stroke-width', '3px')
      return
    }
    await expect(button).toHaveCSS('outline-style', 'solid')
    await expect(button).toHaveCSS('outline-width', '3px')
  }
  try {
    await send(page, 'new-game')
    await ring('.place')
    await ring('.join footer button')
    await pad(page, 0)
    await expect(page.locator('.place').nth(1)).toContainText('Gamepad 1')
    await page.keyboard.press('Space')
    await expect(page.locator('.join p')).toHaveText('1 of 2 ready')
    await pad(page, 0)
    await expect(page.locator('.count')).toContainText('Starting')
    await screenIs(page, 'play')
    await pad(page, 0, 'right')
    await pad(page, 0, 'stop')
    await page.keyboard.press('Escape')
    await ring('.players')
    await expect(page.locator('.slide[aria-current=true]')).toContainText('Gamepad 1')
    await send(page, 'settings')
    await send(page, 'controls')
    await ring('.heading')
    await page.locator('.heading').nth(1).click()
    const move = page.locator('.bind').filter({ hasText: 'Move' })
    await expect(move.locator('span.key.held')).toHaveText('Left stick')
    await expect(move.locator('button.key')).toHaveCount(0)
    await ring('.personal .back')
  } finally {
    await game.close()
  }
})

test('Portuguese hints page whole actions on a narrow multiplayer strip', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  const game = await localGame(page, 2, 'pt')
  try {
    await send(page, 'new-game')
    const slide = page.locator('.slide[aria-current=true]')
    const next = page.locator('.turn').last()
    await expect(slide).toContainText('Teclas 1')
    await expect(slide).toContainText('Segurar')
    await expect(next).toBeEnabled()
    await next.focus()
    await next.press('ArrowRight')
    await expect(page.locator('.turn').first()).toBeFocused()
    await expect(slide.locator('.hint').last()).toBeVisible()
    await expect(slide.locator('.hint').last()).toContainText('Voltar')
    await page.keyboard.press('f')
    await page.keyboard.press('f')
    await page.keyboard.press('Space')
    await screenIs(page, 'play')
    await send(page, 'pause')
    async function checkHints(actions: string[], keys: string[]) {
      const visible = slide.locator('.hint:visible')
      await expect(visible.locator('span')).toHaveText(actions)
      await expect(visible.locator('kbd')).toHaveText(keys)
      const bounds = await slide.locator('.line').evaluate((line) => {
        const box = line.getBoundingClientRect()
        return Array.from(line.children).every((hint) => {
          const rect = hint.getBoundingClientRect()
          return getComputedStyle(hint).visibility === 'hidden' || (rect.left >= box.left && rect.right <= box.right)
        })
      })
      expect(bounds).toBe(true)
    }
    await checkHints(['Mover', 'Escolher'], ['↑', '↓', 'Enter'])
    await expect(next).toBeEnabled()
    await next.click()
    await checkHints(['Voltar'], ['Esc'])
    await expect(next).toBeDisabled()
    await page.locator('.turn').first().click()
    await checkHints(['Mover', 'Escolher'], ['↑', '↓', 'Enter'])
  } finally {
    await game.close()
  }
})

for (const language of ['en', 'pt'])
  test('Three players fit on large Controls screens and overflow fades on phones in ' + language, async ({ page }) => {
    const game = await localGame(page, 2, language)
    try {
      await send(page, 'new-game')
      await pad(page, 0)
      await page.keyboard.press('f')
      await pad(page, 0)
      await page.keyboard.press('f')
      await page.keyboard.press('Space')
      await screenIs(page, 'play')
      await send(page, 'pause')
      await send(page, 'settings')
      await send(page, 'controls')
      await page.locator('.heading').nth(2).click()
      const list = page.locator('.personal .items')
      await expect(list.locator('.heading')).toHaveCount(3)
      async function checkSize(width: number, height: number) {
        await page.setViewportSize({ width, height })
        await frames(page, 5)
        if (width >= 810) {
          const layout = await list.evaluate((element) => {
            const box = element.getBoundingClientRect()
            const clipped = Array.from(element.children).filter((row) => {
              const bounds = row.getBoundingClientRect()
              return bounds.top < box.top || bounds.bottom > box.bottom
            })
            return [element.scrollTop, element.scrollHeight - element.clientHeight, clipped.length]
          })
          expect(layout).toEqual([0, 0, 0])
          await expect(list).toHaveCSS('mask-image', 'none')
        } else {
          if (width === 640) {
            await list.locator('button.key').first().click()
            await page.keyboard.press('Space')
            await expect(page.locator('.controls-status .mark')).toBeVisible()
            const heading = await list.locator('[aria-expanded=true]').boundingBox()
            const move = await list.locator('.bind').first().boundingBox()
            expect(move!.y).toBeGreaterThanOrEqual(heading!.y + heading!.height)
          }
          await list.evaluate((element) => (element.scrollTop = 0))
          await expect(list).toHaveCSS('mask-image', /linear-gradient/)
          const keys = await list
            .locator('button.key')
            .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().top))
          expect(keys).toHaveLength(2)
          expect(keys[0]).toBeCloseTo(keys[1]!, 0)
        }
      }
      await checkSize(640, 360)
      await checkSize(810, 1080)
      await checkSize(360, 640)
      await checkSize(1280, 720)
    } finally {
      await game.close()
    }
  })
