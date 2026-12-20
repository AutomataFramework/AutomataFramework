import {
  answerStartup,
  expect,
  framed,
  frames,
  noGraphicsCard,
  open,
  padPress,
  padStandIn,
  screenIs,
  test,
} from '../lib/fixture.ts'
import { required, leave } from '../lib/fullscreen.ts'
import { keep } from '../lib/notice-page.ts'
import { builtWithSix, closeSix, shellWords, six } from '../lib/six-languages.ts'

test.afterAll(closeSix)
const options = { topBar: {}, pressToStart: true, turnSideways: false, flashingWarning: false, gpuWarning: false }
for (const language of six)
  test(`G54 G55 · one gate and a full back card in ${language} at Bigger text 2`, async ({ page }, info) => {
    const game = await framed((await builtWithSix()).built, options)
    try {
      await required(page)
      await keep(page, { language, textSize: 2 })
      await open(page, game.url, '', 'left')
      const words = shellWords(language)
      const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches)
      const button = page.getByRole('button', { name: words[touch ? 'fullscreenTap' : 'fullscreenClick']! })
      await expect(button).toBeVisible()
      expect(await page.evaluate(() => window['__automata'].device().gate)).toBe(true)
      await page.screenshot({ path: info.outputPath('gate.png') })
      await page.setViewportSize({ width: 640, height: 183 })
      await frames(page)
      expect(
        await button.evaluate((node) => {
          const box = node.getBoundingClientRect()
          return [...node.children].every((child) => {
            const rect = child.getBoundingClientRect()
            return rect.top >= box.top && rect.bottom <= box.bottom && rect.width <= box.width
          })
        }),
      ).toBe(true)
      await page.screenshot({ path: info.outputPath('short.png') })
      if (touch) await button.tap()
      else await page.keyboard.press(language === 'en' ? 'Enter' : 'Space')
      await page.waitForFunction(() => window['__automata'].started)
      await screenIs(page, 'play')
      expect(
        await page.evaluate(() => document.fullscreenElement?.contains(document.querySelector('header,[role=banner]'))),
      ).toBe(true)
      if (language === 'en') await page.getByRole('button', { name: 'Leave full screen' }).click()
      else await leave(page)
      const back = page.getByRole('button', { name: words.fullscreenBack! })
      await expect(back).toBeVisible()
      expect(await page.evaluate(() => window['__automata'].device().back)).toBe(true)
      const tick = () => page.evaluate(() => window['__automata'].state().tick)
      const before = await tick()
      await frames(page, 10)
      expect(await tick()).toBe(before)
      await page.screenshot({ path: info.outputPath('back.png') })
      await back.click()
      await expect.poll(tick).toBeGreaterThan(before)
    } finally {
      await game.close()
    }
  })
test('G57 · refused gamepad entry continues for the visit', async ({ page, game }) => {
  await required(page, 'deny')
  await padStandIn(page)
  await open(page, game, '', 'left')
  await expect(page.locator('.automata-press-to-start')).toBeVisible()
  await padPress(page, 0)
  await answerStartup(page)
  await expect(page.locator('.automata-press-to-start')).toHaveCount(0)
})
test('G56 G60 · iPhone Safari asks last and only once', async ({ page, game }) => {
  await required(page, 'unavailable')
  await noGraphicsCard(page)
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'userAgent', { value: 'iPhone Version/18 Mobile Safari/605' }),
  )
  await open(page, game, '', 'left')
  await page.getByRole('button', { name: 'Go on' }).click()
  await expect(page.getByText(/starts fresh/)).toHaveCount(0)
  await page.locator('.modal button.primary').click()
  await expect(page.getByText(/may run slowly/)).toBeVisible()
  await page.locator('.modal button.primary').click()
  const tip = page.getByText(/starts fresh/)
  await expect(tip).toBeVisible()
  await expect(tip.locator('svg')).toBeVisible()
  await answerStartup(page)
  await open(page, game, '', 'left')
  await page.waitForFunction(() => window['__automata'].started)
  await expect(tip).toHaveCount(0)
})

for (const reason of ['save', 'standalone', 'display', 'iPad'])
  test(`G56 · no Home Screen tip with ${reason}`, async ({ page, game }) => {
    await required(page, 'unavailable')
    await keep(page, { language: 'en', flashSeen: true, gpuNoted: true })
    await page.addInitScript((why) => {
      Object.defineProperty(navigator, 'userAgent', {
        value: (why === 'iPad' ? 'iPad' : 'iPhone') + ' Version/18 Mobile Safari/605',
      })
      if (why === 'save') localStorage.setItem('automata:test-game:save:1', 'unknown version')
      if (why === 'standalone') Object.defineProperty(navigator, 'standalone', { value: true })
      if (why === 'display') {
        const media = window.matchMedia.bind(window)
        window.matchMedia = (query) => media(query === '(display-mode: standalone)' ? 'all' : query)
      }
    }, reason)
    await open(page, game, '', 'left')
    await expect.poll(() => page.evaluate(() => window['__automata'].started)).toBe(true)
    await expect(page.getByText(/starts fresh/)).toHaveCount(0)
  })

test('G54 · the outside strip shares the full-screen target', async ({ page, served }) => {
  const game = await framed(served.built, { ...options, controlsBanner: true })
  try {
    await required(page)
    await keep(page, { language: 'en' })
    await open(page, game.url, '?inside&strip', 'left')
    await page.locator('.automata-press-to-start').click()
    const strip = page.locator('.automata-controls-banner')
    await expect(strip).toBeVisible()
    expect(await strip.evaluate((node) => document.fullscreenElement?.contains(node))).toBe(true)
  } finally {
    await game.close()
  }
})

test('G55 · leaving over a menu restores the menu', async ({ page, game }, info) => {
  await required(page, 'inside')
  await keep(page, { language: 'es', textSize: 2, flashSeen: true, gpuNoted: true })
  await open(page, game)
  await page.evaluate(() => window['__automata'].send('skip'))
  await screenIs(page, 'menu')
  await page.setViewportSize({ width: 640, height: 183 })
  const settings = page.getByRole('button', { name: /Ajustes/ })
  await settings.focus()
  await leave(page)
  const back = page.getByRole('button', { name: shellWords('es').fullscreenBack! })
  await expect(back).toBeVisible()
  await frames(page, 10)
  await page.screenshot({ path: info.outputPath('back-menu.png') })
  await back.click()
  await expect(back).toHaveCount(0)
  await screenIs(page, 'menu')
  await expect(settings).toBeFocused()
})

test('G54 · the gate uses the pointer inside an allowed frame', async ({ page, game }) => {
  await required(page)
  await page.setContent(`<iframe width="540" height="183" allow="fullscreen; gamepad" src="${game}"></iframe>`)
  const frame = page.frameLocator('iframe')
  const embedded = await (await page.locator('iframe').elementHandle()).contentFrame()
  if (!embedded) throw new Error('Missing game frame')
  await embedded.waitForFunction(() => window['__automata']?.ready)
  const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches)
  const start = frame.getByRole('button', {
    name: touch ? 'Tap to play in full screen' : 'Click to play in full screen',
  })
  await expect(start).toBeVisible()
  await start.click()
  await expect(frame.getByRole('button', { name: 'Go on' })).toBeVisible()
})
