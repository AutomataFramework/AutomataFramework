import type { Page } from '@playwright/test'
import { uiGame } from '../fixtures/ui-v2/game.ts'
import { audit } from '../lib/audit/audit.ts'
import { insets, prepareScene, viewports } from '../lib/audit/scenes.ts'
import { expect, open, screenIs, test } from '../lib/fixture.ts'
import { localGame } from '../lib/local-game.ts'
import { closeSix } from '../lib/six-languages.ts'

test.use({ deviceScaleFactor: 2 })
test.afterAll(closeSix)

async function touch(page: Page) {
  const canvas = page.locator('canvas')
  await canvas.dispatchEvent('pointerdown', { pointerType: 'touch' })
  await canvas.dispatchEvent('pointerup', { pointerType: 'touch' })
  await expect(page.locator('.automata-controls-banner')).toHaveAttribute('data-slide', 'touch')
}

for (const size of ['se-p', 'se-l', 'zero', 'box', 'desk'] as const) {
  test('host bars and safe game frame on ' + size, async ({ page }) => {
    const zeroInsets = size === 'zero'
    const frame = zeroInsets ? 'se-l' : size
    const phone = frame === 'se-p' || frame === 'se-l'
    const game = await uiGame(phone)
    try {
      await prepareScene(page, { frame, view: 'hud', context: 'talk', zeroInsets })
      await open(page, game.url)
      await screenIs(page, 'play')
      if (phone) {
        await touch(page)
        const safe = zeroInsets ? insets.desk : insets[frame]
        const bar = page.locator('.automata-top-bar')
        await expect(bar).toHaveCSS('padding-left', 16 + safe.left + 'px')
        await expect(bar).toHaveCSS('padding-right', 8 + safe.right + 'px')
        const strip = page.locator('.automata-controls-banner')
        await expect(strip.locator('.turn, .name')).toHaveCount(0)
        const targets = await bar
          .locator('button, a')
          .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().toJSON()))
        expect(targets.length).toBeGreaterThan(0)
        for (const target of targets) {
          expect(target.width).toBeGreaterThanOrEqual(44)
          expect(target.height).toBeGreaterThanOrEqual(44)
        }
        const row = strip.locator('.line.legend')
        await expect(row.locator('.hint').first()).toBeVisible()
        await expect(row).toHaveCSS('height', zeroInsets ? '24px' : '14px')
        await expect(row).toHaveCSS('font-size', zeroInsets ? '15px' : '12px')
        const faces = row.locator('kbd.face')
        await expect(faces.first()).toHaveCSS('font-size', zeroInsets ? '15px' : '12px')
        await Promise.all((await faces.all()).map((face) => expect(face).toHaveCSS('border-top-width', '0px')))
        if (!zeroInsets) expect((await row.boundingBox())?.y).toBe(viewports[frame].height - 34 + 4)
        await expect(page.locator('[data-automata=box] > .automata-safe')).toHaveCSS(
          'width',
          viewports[frame].width - safe.left - safe.right + 'px',
        )
      }
      const { findings } = await audit(page, frame, zeroInsets)
      const frameChecks = new Set(['viewport', 'frame', 'safe-area', 'home-indicator', 'bounds', 'hit-overlap'])
      expect(findings.filter(({ check }) => frameChecks.has(check))).toEqual([])
      if (frame === 'se-p') {
        await page.evaluate(() => document.documentElement.style.setProperty('--automata-safe-bottom', '40px'))
        await expect(page.locator('[data-automata=box] > .automata-safe')).toHaveCSS('bottom', '6px')
      }
    } finally {
      await game.close()
    }
  })
}

test('keyboard and gamepad slides keep both full heights', async ({ page }) => {
  const game = await uiGame(true)
  try {
    await prepareScene(page, { frame: 'se-l', view: 'hud', context: 'talk' })
    await open(page, game.url)
    await touch(page)
    const strip = page.locator('.automata-controls-banner')
    await page.keyboard.press('Shift')
    await expect(strip).toHaveAttribute('data-slide', 'desk')
    await expect(strip).toHaveCSS('height', '96px')
    // Changing input also resizes the scroller. Let it reach the keyboard slide before turning back.
    await expect(strip.locator('.slide:not([inert])')).toBeInViewport({ ratio: 0.99 })
    await strip.getByRole('button', { name: 'Previous' }).click()
    await expect(strip).toHaveAttribute('data-slide', 'pad')
    await page.setViewportSize({ width: 720, height: 375 })
    await expect(strip).toHaveCSS('height', '64px')
    await expect(strip.locator('.slide:not([inert]) .name')).toBeVisible()
  } finally {
    await game.close()
  }
})

test('local seats keep the full touch slide', async ({ page }) => {
  await page.setViewportSize(viewports['se-p'])
  const game = await localGame(page)
  try {
    await touch(page)
    const strip = page.locator('.automata-controls-banner')
    await expect(strip).toHaveCSS('height', '96px')
    await expect(strip.locator('.turn')).toHaveCount(2)
    await page.setViewportSize(viewports.desk)
    await expect(strip).toHaveCSS('height', '64px')
  } finally {
    await game.close()
  }
})
