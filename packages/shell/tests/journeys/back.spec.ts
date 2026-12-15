// Step 4, criterion 16: after the player's first press, the browser's Back does what Escape does on a screen: one step
// back per press, a dialog closed, play paused. On the first screen it leaves the page. In a frame, or with
// "backGesture": false in the page file, the shell leaves Back alone.
import type { Page } from '@playwright/test'
import { expect, framed, open, openSection, reopened, screenIs, test } from '../lib/fixture.ts'

const isTouch = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)

test('16: Back goes back one screen per press, pauses play, leaves a waiting action, and leaves the page from the menu', async ({
  page,
  game,
}) => {
  await page.goto('about:blank')
  await open(page, game)
  test.skip(await isTouch(page), 'keys are walked on the computer')
  // The first key is the player's first gesture; it skips the splash.
  await page.keyboard.press('Space')
  await screenIs(page, 'menu')
  await page.getByRole('button', { name: 'Settings' }).click()
  await screenIs(page, 'settings')
  await page.getByRole('button', { name: 'Controls' }).click()
  await screenIs(page, 'controls')
  // A waiting action is a step of its own.
  // By keys, so the caps show keys. Step 8: the key rows are in the "Your keys" drop-down.
  await openSection(page, 'Your keys', 'keys')
  await page
    .getByRole('button', { name: /^Jump: / })
    .first()
    .focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Jump: Press a key…' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Jump: Space' })).toBeVisible()
  await screenIs(page, 'controls')
  await page.goBack()
  await screenIs(page, 'settings')
  // The shell's own way back (Escape) keeps the steps and the page's history in step.
  await page.getByRole('button', { name: 'Controls' }).click()
  await screenIs(page, 'controls')
  await page.keyboard.press('Escape')
  await screenIs(page, 'settings')
  await page.goBack()
  await screenIs(page, 'menu')
  await page.getByRole('button', { name: 'New game' }).click()
  await screenIs(page, 'play')
  await page.goBack()
  await screenIs(page, 'pause')
  await page.getByRole('button', { name: 'Resume' }).click()
  await screenIs(page, 'play')
  // A step must run first, or a new game has nothing to lose and Main menu below would not ask (a busy machine can
  // pause before the first step; flaky record 2026-12-09-saves-keys-leave-after-load).
  await page.waitForFunction(() => window['__automata'].state().tick > 0)
  await page.keyboard.press('Escape')
  await screenIs(page, 'pause')
  // A question is a step: Back closes it and stays (play is not saved, so Main menu asks first).
  await page.getByRole('button', { name: 'Main menu' }).click()
  await expect(page.getByRole('button', { name: 'Leave', exact: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Leave', exact: true })).toHaveCount(0)
  await screenIs(page, 'pause')
  await page.getByRole('button', { name: 'Main menu' }).click()
  await page.getByRole('button', { name: 'Leave', exact: true }).click()
  await screenIs(page, 'menu')
  // On the first screen Back leaves the page, as it would with no shell.
  await page.goBack()
  await expect(page).toHaveURL('about:blank')
})

test('16: after a reload on a deeper screen, one Back from the first screen leaves the page', async ({
  page,
  game,
}) => {
  await page.goto('about:blank')
  await open(page, game)
  test.skip(await isTouch(page), 'keys are walked on the computer')
  await page.keyboard.press('Space')
  await screenIs(page, 'menu')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Controls' }).click()
  await screenIs(page, 'controls')
  await page.reload()
  await reopened(page)
  await page.keyboard.press('Space')
  await screenIs(page, 'menu')
  await page.goBack()
  await expect(page).toHaveURL('about:blank')
})

test('16: with "backGesture": false the shell pushes nothing, so Back leaves the page at once', async ({
  page,
  served,
}) => {
  const copy = await framed(served.built, { backGesture: false }, { start: 'own' })
  try {
    await page.goto('about:blank')
    await open(page, copy.url)
    test.skip(await isTouch(page), 'keys are walked on the computer')
    await page.keyboard.press('Space')
    await screenIs(page, 'menu')
    await page.getByRole('button', { name: 'Settings' }).click()
    await screenIs(page, 'settings')
    expect(await page.evaluate(() => history.length)).toBe(2)
    await page.goBack()
    await expect(page).toHaveURL('about:blank')
  } finally {
    await copy.close()
  }
})

test('16: inside a frame the shell leaves the page history alone', async ({ page, game }) => {
  test.skip(await page.evaluate(() => 'ontouchstart' in window), 'keys are walked on the computer')
  await page.setContent(`<iframe src="${game}" style="width:640px;height:400px"></iframe>`)
  const inner = page.frames()[1]
  if (!inner) throw new Error('The frame did not load.')
  await inner.waitForFunction(() => window['__automata']?.ready === true, undefined, { timeout: 20_000 })
  const before = await page.evaluate(() => history.length)
  // A press inside the frame is the player's first gesture; then the screens go forward three steps.
  await page.locator('iframe').click()
  await inner.evaluate(() => {
    const a = window['__automata']
    for (const e of ['skip', 'settings', 'controls']) a.send(e)
  })
  await inner.waitForFunction(() => window['__automata'].screen() !== 'splash')
  expect(await page.evaluate(() => history.length)).toBe(before)
})
