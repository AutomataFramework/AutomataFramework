import { test, expect, framed, open, padStandIn, padHold, frames } from '../lib/fixture.ts'
import { addPack } from '../lib/pack.ts'
import { tick } from '../lib/game-pieces.ts'
for (const play of ['slow', 'hold']) {
  test(`B36–B40 and B78 · Inventory, Equipment and Quick items ${play}`, async ({ page, served }, info) => {
    const copy = await framed(served.built, {})
    try {
      addPack(copy.dir, play)
      await page.clock.install()
      await open(page, copy.url, '?pack&touch')
      const button = (name: string) => page.getByRole('button', { name, exact: true })
      const shoot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
      const quick = button('Quick items')
      await expect(quick).toBeVisible()
      await shoot('quick')
      if (info.project.use.hasTouch) await quick.tap()
      else await quick.click()
      const wheel = page.getByRole('dialog', { name: 'Quick items' })
      await expect(wheel).toBeVisible()
      await shoot('wheel')
      await page.clock.pauseAt(new Date(Date.now() + 1000))
      const before = await tick(page)
      await page.clock.runFor(1000)
      expect(Math.abs((await tick(page)) - before - (play === 'slow' ? 15 : 0))).toBeLessThan(3)
      await page.clock.resume()
      const target = wheel.getByRole('button', { name: /×5/ })
      const size = await target.boundingBox()
      expect(Math.min(size!.width, size!.height)).toBeGreaterThanOrEqual(44)
      if (info.project.use.hasTouch) {
        const centre = await wheel.locator('section').boundingBox()
        const pointer = { pointerType: 'touch', pointerId: 2 }
        await wheel.dispatchEvent('pointerdown', {
          ...pointer,
          clientX: centre!.x + centre!.width / 2,
          clientY: centre!.y + centre!.height / 2,
        })
        const end = { ...pointer, clientX: size!.x + 22, clientY: size!.y + 22 }
        await wheel.dispatchEvent('pointermove', end)
        await expect(target).toHaveAttribute('aria-pressed', 'true')
        await wheel.dispatchEvent('pointerup', end)
      } else await target.click()
      await expect(wheel).toHaveCount(0)
      await expect(quick.locator('b')).toBeVisible()
      await expect(quick.locator('b')).toHaveCount(0, { timeout: 6500 })
      await expect(quick).toBeVisible()
      await button('Select').click()
      await shoot('inventory')
      const tabs = page.locator('.game-screen .items')
      await tabs.getByRole('button', { name: 'Equipment', exact: true }).click()
      await expect(tabs.getByRole('button', { name: /×4/ })).toHaveCount(0)
      await tabs.getByRole('button', { name: 'All', exact: true }).click()
      await page.getByRole('button', { name: /×4/ }).click()
      await button('Use').click()
      await expect(page.getByRole('dialog').last()).toContainText('×3')
      await button('Drop').click()
      await expect(page.getByRole('dialog').last()).toContainText('×2')
      await button('Back').click()
      await page.locator('[data-tab-bar]').getByRole('button', { name: 'Equipment' }).click()
      await page.getByRole('button', { name: /Nothing worn/ }).click()
      await button('Equip').first().click()
      await expect(page.getByText(/2 → 5/)).toBeVisible()
      await shoot('equipment')
      await button('Equip').click()
      await expect(page.getByText(/5 → 2/)).toBeVisible()
      await button('Take off').click()
      await expect(page.getByRole('button', { name: /Nothing worn/ })).toBeVisible()
    } finally {
      await copy.close()
    }
  })
}

test('B37 and B78 · stick picks, centre cancels and short pads stay apart', async ({ page, served }, info) => {
  const copy = await framed(served.built, {})
  try {
    addPack(copy.dir, 'hold')
    await padStandIn(page)
    await open(page, copy.url, '?pack&touch')
    const wheel = page.getByRole('dialog', { name: 'Quick items' })
    await page.keyboard.down('q')
    await expect(wheel).toBeVisible()
    await page.keyboard.up('q')
    await expect(wheel).toHaveCount(0)
    await padHold(page, 4, true)
    await expect(wheel).toBeVisible()
    await padHold(page, 12, true)
    await expect(wheel.getByRole('button', { name: /×5/ })).toHaveAttribute('aria-pressed', 'true')
    await padHold(page, 4, false)
    await padHold(page, 12, false)
    await expect(wheel).toHaveCount(0)
    for (const height of [183, 212]) {
      // oxlint-disable-next-line no-await-in-loop -- check both heights in the same game
      await test.step(String(height), async () => {
        await page.setViewportSize({ width: 640, height })
        await frames(page)
        const pads = await page.locator('.touch .pad.button').evaluateAll((nodes) =>
          nodes.map((node) => {
            const rect = node.getBoundingClientRect()
            return [innerWidth - rect.x - rect.width / 2, innerHeight - rect.y - rect.height / 2, rect.width]
          }),
        )
        expect(pads).toEqual([
          [52, 56, 80],
          [130, 38, 60],
          [186, 81, 60],
          [140, 141, 60],
        ])
        await page.screenshot({ path: info.outputPath('pads-' + height + '.png') })
        await page.locator('[data-quick]').click()
        await expect(wheel.getByRole('button', { name: /×4/ })).toBeVisible()
        await wheel.locator('section').click()
        await page.getByRole('button', { name: 'Select', exact: true }).click()
        await expect(page.locator('[data-tab-bar] select')).toBeVisible()
        await page.locator('[data-tab-bar] select').selectOption({ label: 'Equipment' })
        await expect(page.locator('.items')).not.toContainText('Bread')
        await page.getByRole('button', { name: 'Close', exact: true }).click()
        await expect(wheel).toHaveCount(0)
      })
    }
  } finally {
    await copy.close()
  }
})
