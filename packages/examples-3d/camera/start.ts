import { expect, type Page } from '@playwright/test'

export async function chooseGalleryLanguage(page: Page) {
  const proceed = page.getByRole('button', { name: 'Go on', exact: true })
  const play = page.getByRole('button', { name: 'Start', exact: true })
  await proceed.or(play).first().waitFor({ timeout: 120000 })
  if (await proceed.isVisible()) await proceed.tap()
}

function portraitGallery(page: Page) {
  const size = page.viewportSize()
  return size && size.width < size.height && ['/looks/', '/camera/'].includes(new URL(page.url()).pathname)
}

export async function start(page: Page, firstVisit = true) {
  page.setDefaultTimeout(60000)
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  // The first gesture starts the renderer. SwiftShader can still be compiling
  // the scene after the button was actionable and the tap was dispatched.
  await button(/^(Tap|Click) to try$/).tap({ timeout: 120000 })
  if (['/looks/', '/modern/'].includes(new URL(page.url()).pathname)) await chooseGalleryLanguage(page)
  if (firstVisit) {
    // Switching input devices between touch down and click can resize the
    // controls banner and move Start out from under a portrait tap.
    const touch = portraitGallery(page)
    const navigate = (item: ReturnType<typeof button>) => (touch ? item.tap() : item.press('Enter'))
    await navigate(button('Settings'))
    // Keep the render targets stable during pixel reads, including on software renderers.
    await navigate(button('Graphics: More'))
    await page.waitForFunction(() => window['__automata'].graphics().level === 1)
    await navigate(button('Controls'))
    await expect(button('Move the on-screen buttons')).toBeVisible()
    await navigate(page.locator('button.back'))
    await navigate(button('Sound'))
    await expect(page.getByText('Everything', { exact: true })).toBeVisible()
    await navigate(page.locator('button.back'))
    await navigate(page.locator('button.back'))
  }
  await button('Start').tap()
  await page.waitForFunction(() => window['__automata'].screen() === 'play')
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
  if (await button.isVisible()) {
    if (portraitGallery(page)) await button.press('Enter')
    else await button.tap()
  }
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
