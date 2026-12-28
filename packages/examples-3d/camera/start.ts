import { expect, type Page } from '@playwright/test'

export async function start(page: Page, firstVisit = true) {
  page.setDefaultTimeout(60000)
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  // The first gesture starts the renderer. SwiftShader can still be compiling
  // the scene after the button was actionable and the tap was dispatched.
  await button(/^(Tap|Click) to try$/).tap({ timeout: 120000 })
  if (firstVisit) {
    await button('Settings').press('Enter')
    // Keep the render targets stable during pixel reads, including on software renderers.
    await button('Graphics: More').press('Enter')
    await page.waitForFunction(() => window['__automata'].graphics().level === 1)
    await button('Controls').press('Enter')
    await expect(button('Move the on-screen buttons')).toBeVisible()
    await page.locator('button.back').press('Enter')
    await button('Sound').press('Enter')
    await expect(page.getByText('Everything', { exact: true })).toBeVisible()
    await page.locator('button.back').press('Enter')
    await page.locator('button.back').press('Enter')
  }
  await button('Start').tap()
  await expect(page.locator('.chip.text').first()).toBeVisible()
  await expect(page.locator('.automata-controls-banner')).toBeVisible()
  if (page.viewportSize()?.width === 1280) {
    const keyboard = page.getByRole('group', { name: 'Keyboard and mouse', includeHidden: true }).locator('.line')
    await page.evaluate(() => document.fonts.ready.then(() => true))
    expect(await keyboard.evaluate((line) => line.scrollWidth - line.clientWidth)).toBe(0)
  }
  // With splats active a live frame can block dispatch of both pause and resume.
  await button('Pause').tap({ timeout: 120000 })
  const paused = await page.evaluate(() => window['__automata'].state().tick)
  await button('Resume').tap({ timeout: 120000 })
  await expect(button('Pause')).toBeVisible()
  await page.waitForFunction((tick) => window['__automata'].state().tick > tick, paused)
}
export async function resume(page: Page) {
  const button = page.getByRole('button', { name: 'Resume', exact: true })
  if (await button.isVisible()) await button.tap()
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
}

export async function testPointerLock(page: Page) {
  const canvas = page.locator('canvas').first()
  // Headless pages reject native lock. Exercise the canvas listener and the browser change event.
  await canvas.evaluate((target) => {
    function lock(active: boolean) {
      Object.defineProperty(document, 'pointerLockElement', { configurable: true, value: active ? target : null })
      document.dispatchEvent(new Event('pointerlockchange'))
    }
    target.requestPointerLock = async () => lock(true)
    document.exitPointerLock = () => lock(false)
  })
  await canvas.click()
  await page.waitForFunction(() => !!document.pointerLockElement)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.pointerLockElement)
  await resume(page)
}
