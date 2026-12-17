import type { Page } from '@playwright/test'
import {
  answerStartup,
  expect,
  framed,
  frames,
  keptSettings,
  open,
  padStandIn,
  screenIs,
  test,
} from '../lib/fixture.ts'
import { boxes, card, fit, keep, pageProblems, send, settingsKey, settled, words } from '../lib/notice-page.ts'
import { builtWithSix, closeSix, six } from '../lib/six-languages.ts'

const mark = 'automata:test-game:start'
const readMark = (page: Page) => page.evaluate((key) => localStorage.getItem(key), mark)
const saves = (page: Page) =>
  page.evaluate(() =>
    Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith('automata:test-game:save:'))),
  )

async function recovery(page: Page, language = 'en') {
  const text = words(language)
  const dialog = card(page)
  await expect(dialog).toHaveAccessibleName(text['safeStart'] ?? '')
  await expect(dialog).toHaveAttribute('aria-modal', 'true')
  await expect(dialog.locator('p.text')).toHaveText(text['safeStartBody'] ?? '')
  await expect(dialog.getByRole('button')).toHaveText([text['safeStartDefaults'] ?? '', text['safeStartAgain'] ?? ''])
  await expect(dialog.locator('button.primary')).toBeFocused()
  expect(await page.evaluate(() => window['__automata'].started)).toBe(false)
  await settled(page)
}

async function menu(page: Page) {
  await page.waitForFunction(() => window['__automata']?.started)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await expect(card(page)).toHaveCount(0)
  expect(await readMark(page)).toBeNull()
}

async function firstVisit(page: Page) {
  await expect(page.getByRole('button', { name: 'Go on' })).toBeVisible()
  await send(page, 'language-picked')
  await expect(card(page)).toHaveAccessibleName(words('en')['flashingTitle'] ?? '')
  await answerStartup(page)
  await menu(page)
  expect((await keptSettings(page))['music']).toBe(60)
}

test('7: after a broken start, default settings bring back the menu and Save 1 still plays', async ({ page, game }) => {
  // WebKit can open its stage without a canvas context. Fail the font lookup during loading on every engine.
  await page.addInitScript((key) => {
    if (!sessionStorage.getItem('break-start')) return
    const fonts = document.fonts
    Object.defineProperty(document, 'fonts', {
      get() {
        if (sessionStorage.getItem('break-start') && localStorage.getItem(key) === 'starting') {
          sessionStorage.removeItem('break-start')
          throw new Error('Font lookup failed')
        }
        return fonts
      },
    })
  }, mark)
  await open(page, game)
  await menu(page)
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await send(page, 'pause')
  await send(page, 'save')
  await send(page, 'save-slot-1')
  await send(page, 'back')
  await send(page, 'settings')
  await send(page, 'sound')
  await page.getByRole('slider', { name: 'Music' }).press('ArrowLeft')
  expect((await keptSettings(page))['music']).toBe(55)
  const before = await saves(page)
  expect(before['automata:test-game:save:1']).toBeTruthy()
  await page.evaluate(() => sessionStorage.setItem('break-start', '1'))
  await page.reload()
  await expect(page.getByText(/It cannot start here. Font lookup failed/)).toBeVisible()
  expect(await readMark(page)).toBe('starting')
  await page.reload()
  await recovery(page)
  const main = card(page).locator('button.primary')
  if (test.info().project.use.hasTouch) await main.tap()
  else await main.click()
  await firstVisit(page)
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
  expect(await saves(page)).toEqual(before)
  await send(page, 'continue')
  await screenIs(page, 'saves')
  await send(page, 'slot-1')
  await screenIs(page, 'play')
  await page.waitForFunction(() => window['__automata'].state().tick > 0)
  await page.reload()
  await menu(page)
})

for (const input of ['second button', 'Escape', 'pad B', 'Back', 'ArrowDown', 'Enter', 'pad A'])
  test(`8, 9: the focused recovery page takes ${input}`, async ({ page, game }) => {
    if (input.startsWith('pad')) await padStandIn(page)
    await keep(page, { music: 5, flashSeen: true, gpuNoted: true })
    await page.addInitScript((key) => {
      if (!sessionStorage.getItem('marked')) localStorage.setItem(key, 'starting')
      sessionStorage.setItem('marked', '1')
    }, mark)
    await open(page, game, '', 'left')
    await recovery(page)
    if (input === 'second button') {
      const second = card(page).getByRole('button').last()
      if (test.info().project.use.hasTouch) await second.tap()
      else await second.click()
    } else if (input === 'Back') {
      await card(page).locator('h1').click()
      await page.goBack()
    } else if (input.startsWith('pad')) {
      // The answer reloads the page on the pad's first frame, before a release could be read.
      await page.evaluate(
        (index) => {
          const pad = navigator.getGamepads()[0]!
          Object.assign(pad.buttons[index]!, { pressed: true, value: 1 })
        },
        input === 'pad A' ? 0 : 1,
      )
    } else {
      if (input === 'ArrowDown') {
        await page.keyboard.press(input)
        await expect(card(page).getByRole('button').last()).toBeFocused()
      }
      await page.keyboard.press(input === 'Escape' ? input : 'Enter')
    }
    if (input === 'Enter' || input === 'pad A') await firstVisit(page)
    else {
      await menu(page)
      expect((await keptSettings(page))['music']).toBe(5)
    }
  })

test('11: reloading at the loading bar or the flashing warning never asks for recovery', async ({ page, game }) => {
  const held = Promise.withResolvers<void>()
  await keep(page, { language: 'en' })
  await page.route(
    '**/sounds/point.wav',
    async (route) => {
      await held.promise
      await route.continue()
    },
    { times: 1 },
  )
  try {
    await page.goto(game)
    await expect.poll(() => readMark(page)).toBe('starting')
    await expect(page.getByRole('progressbar')).toBeVisible()
    await page.reload()
  } finally {
    held.resolve()
  }
  const warning = words('en')['flashingTitle'] ?? ''
  await expect(card(page)).toHaveAccessibleName(warning)
  expect(await readMark(page)).toBeNull()
  await page.reload()
  await expect(card(page)).toHaveAccessibleName(warning)
  await answerStartup(page)
  await menu(page)
})

async function pageError(page: Page) {
  const caught = page.waitForEvent('pageerror')
  await page.evaluate(() =>
    setTimeout(() => {
      throw new Error('broken page')
    }, 0),
  )
  await caught
  await frames(page)
}

test('12: the guard marks an error during a question but leaves play alone', async ({ page, game }) => {
  await open(page, game, '', 'left')
  await screenIs(page, 'pick-language')
  await pageError(page)
  expect(await readMark(page)).toBe('starting')
  await page.reload()
  await recovery(page)
  await page.keyboard.press('Enter')
  await firstVisit(page)
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await frames(page)
  await pageError(page)
  expect(await readMark(page)).toBeNull()
})

const looks = [
  { name: 'normal', textSize: 0, readableFont: false },
  { name: 'bt2', textSize: 2, readableFont: false },
  { name: 'bt2-dyslexia', textSize: 2, readableFont: true },
]

test.afterAll(closeSix)

for (const size of boxes.filter((box) => box.viewport.width >= 640 || box.viewport.width === 360))
  test.describe(`10: ${size.name}`, () => {
    const { width, height } = size.viewport
    const touch = width !== 1280 && !size.example
    test.use({ viewport: size.viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 })
    let copy: Awaited<ReturnType<typeof framed>> | undefined
    test.beforeAll(async () => {
      if (!touch && !size.example) return
      // The touch boards open with a tap. A fresh browser with no gesture yet shows the keyboard ring.
      const extra = size.example ? { controlsBanner: true, topBar: {} } : {}
      copy = await framed((await builtWithSix()).built, { pressToStart: true, ...extra }, { start: 'own' })
    })
    test.afterAll(async () => {
      await copy?.close()
    })
    for (const language of six)
      test(`the two answers fit at all three looks in ${language}`, async ({ page }, info) => {
        const game = copy ?? (await builtWithSix())
        await page.addInitScript(
          ({ start, settings, language: code, looks: styles }) => {
            const look = styles.find((item) => item.name === new URLSearchParams(location.search).get('look'))
            localStorage.setItem(start, 'starting')
            localStorage.setItem(
              settings,
              JSON.stringify({ language: code, textSize: look?.textSize, readableFont: look?.readableFont }),
            )
          },
          { start: mark, settings: settingsKey, language, looks },
        )
        // oxlint-disable no-await-in-loop -- each look starts the same game with different stored settings
        for (const look of looks) {
          await page.setViewportSize(size.viewport)
          await open(page, game.url, `?look=${look.name}`, 'left')
          if (touch) await page.locator('.automata-press-to-start').tap()
          if (size.example) await page.locator('.automata-press-to-start').press('Enter')
          await fit(page, size)
          await recovery(page, language)
          await page.evaluate(() => document.fonts.ready)
          await frames(page)
          const shell = page.locator('.automata-shell')
          await expect(shell).toHaveClass(new RegExp(`\\btext-${look.textSize}\\b`))
          expect(await shell.evaluate((node) => node.classList.contains('readable'))).toBe(look.readableFont)
          expect(await shell.evaluate((node) => [node.clientWidth, node.clientHeight])).toEqual([
            width,
            size.framed ?? height,
          ])
          expect(await pageProblems(page, false), look.name).toEqual([])
          if (info.project.name === 'computer' && ['en', 'pt', 'ja'].includes(language)) {
            expect(
              await card(page)
                .locator('button.primary')
                .evaluate((button) => button.matches(':focus-visible')),
            ).toBe(!touch)
            const name = `${width}x${size.framed ?? height}-${language}-${look.name}.png`
            await page.screenshot({ path: info.outputPath(name) })
          }
        }
        // oxlint-enable no-await-in-loop
      })
  })
