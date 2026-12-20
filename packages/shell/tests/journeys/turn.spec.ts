import { answerStartup, choose, expect, frames, open, padPress, padStandIn, screenIs, test } from '../lib/fixture.ts'
import { keep, send } from '../lib/notice-page.ts'
import { builtWithSix, closeSix, shellWords, six } from '../lib/six-languages.ts'
import { hold, orientation } from '../lib/turn.ts'

test.afterAll(closeSix)
test.beforeEach(async ({ page }) => {
  test.skip(!(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)), 'Touch screens only')
})

test('G50 · turning restores menu focus and holds play for sixty frames', async ({ page, game }) => {
  await orientation(page)
  await page.route('**/screens/flow.json', async (route) => {
    const response = await route.fetch()
    const flow = await response.json()
    flow.screens.play.resumeCount = true
    await route.fulfill({ response, json: flow })
  })
  await keep(page, { language: 'en', flashSeen: true })
  await open(page, game)
  await send(page, 'skip')
  const play = page.getByRole('button', { name: 'New game', exact: true })
  await play.focus()
  await hold(page, 'portrait')
  const card = page.getByRole('alertdialog', { name: 'Turn your device sideways' })
  await expect(card.getByRole('button')).toBeFocused()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Tab')
  await expect(card.getByRole('button')).toBeFocused()
  await hold(page, 'landscape')
  await expect(play).toBeFocused()
  await choose(page, 'New game')
  await screenIs(page, 'play')
  const tick = () => page.evaluate(() => window['__automata'].state().tick)
  await hold(page, 'portrait')
  await expect(card).toBeVisible()
  const before = await tick()
  await frames(page, 60)
  expect(await tick()).toBe(before)
  await hold(page, 'landscape')
  await expect(page.locator('.resume-count')).toBeVisible()
  expect(await tick()).toBe(before)
  await expect.poll(tick).toBeGreaterThan(before)
})

for (const way of ['touch', 'keys', 'pad'])
  test(`G53 · dismiss before startup by ${way} for this visit`, async ({ page, game }) => {
    await orientation(page, 'portrait')
    await padStandIn(page)
    await open(page, game, '', 'left')
    const card = page.getByRole('alertdialog', { name: 'Turn your device upright' })
    const button = card.getByRole('button', { name: "My device can't turn" })
    await expect(button).toBeFocused()
    expect(
      await card
        .locator('g')
        .first()
        .evaluate((node) => node.getAnimations().length),
    ).toBe(1)
    if (way === 'touch') await button.tap()
    else if (way === 'keys') {
      await card.getByRole('heading').click()
      await page.keyboard.press('Tab')
      await expect(button).toBeFocused()
      await page.keyboard.press('Enter')
    } else await padPress(page, 0)
    await expect(card).toHaveCount(0)
    await answerStartup(page)
    await hold(page, 'portrait')
    await hold(page, 'landscape')
    await page.evaluate(() => {
      Object.defineProperty(document, 'fullscreenElement', { value: document.body })
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    expect(await page.evaluate(() => Reflect.get(screen.orientation, 'calls'))).toEqual([])
    await expect(card).toHaveCount(0)
  })

test('G51 · full screen locks once, unlocks on exit and falls back after refusal', async ({ page, game }) => {
  await orientation(page)
  await open(page, game)
  const full = (on: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: value ? document.body : null })
      document.dispatchEvent(new Event('fullscreenchange'))
    }, on)
  await full(true)
  await hold(page, 'portrait')
  const card = page.getByRole('alertdialog')
  await expect(card).toHaveCount(0)
  await full(false)
  await expect(card).toBeVisible()
  await page.evaluate(() => Reflect.set(screen.orientation, 'granted', false))
  await full(true)
  await expect(card).toBeVisible()
  expect(await page.evaluate(() => Reflect.get(screen.orientation, 'calls'))).toEqual([
    'landscape',
    'unlock',
    'landscape',
  ])
})

for (const language of six)
  test(`G52 · still phone and Bigger text 2 fit in ${language}`, async ({ page }, info) => {
    await orientation(page, 'portrait')
    await keep(page, { language, textSize: 2, motion: 2 })
    await open(page, (await builtWithSix()).url, '', 'left')
    const card = page.getByRole('alertdialog', { name: shellWords(language).turnToPortrait! })
    await expect(card).toBeVisible()
    async function check(width: number, height: number) {
      await page.setViewportSize({ width, height })
      await frames(page)
      expect(
        await card.evaluate((node) => {
          const box = node.getBoundingClientRect()
          return (
            [...node.querySelectorAll('svg[viewBox="0 0 100 100"],h1,button')].every((child) => {
              const rect = child.getBoundingClientRect()
              return (
                rect.left >= box.left &&
                rect.right <= box.right &&
                rect.top >= box.top &&
                rect.bottom <= box.bottom &&
                child.scrollWidth <= child.clientWidth + 1
              )
            }) && !node.getAnimations({ subtree: true }).length
          )
        }),
      ).toBe(true)
      await page.screenshot({ path: info.outputPath(`${language}-${width}x${height}.png`) })
    }
    await check(360, 640)
    await check(640, 360)
    await check(640, 183)
  })

test('G50 · without an orientation sensor the window decides, and explicit both skips the suggestion', async ({
  page,
  game,
}) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await keep(page, { language: 'en', flashSeen: true })
  await page.addInitScript(() => Object.defineProperty(screen, 'orientation', { value: undefined }))
  let orientations = 'landscape'
  await page.route('**/automata.json', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...(await response.json()), orientations, grows: 'none' } })
  })
  await open(page, game, '', 'left')
  await expect(page.getByRole('alertdialog', { name: 'Turn your device sideways' })).toBeVisible()
  await expect(page.locator('.modal')).toHaveCount(0)
  await page.setViewportSize({ width: 640, height: 360 })
  await answerStartup(page)
  await page.setViewportSize({ width: 360, height: 640 })
  await expect(page.getByRole('alertdialog')).toBeVisible()
  orientations = 'both'
  await open(page, game, '', 'left')
  await page.waitForFunction(() => window['__automata'].started)
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(page.locator('.modal')).toHaveCount(0)
})
