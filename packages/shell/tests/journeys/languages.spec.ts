// Step 7, criteria 1, 3, 5 to 8 and 14, with the edge cases: a language change asks "Keep it?" and goes back by itself;
// the shell's words in six languages and one font, Noto Sans, with a language's pack and letters fetched only when it is
// picked; never a blank letter and never a wait. The test game lists two languages, so most cases play a copy built with
// all six listed and the game's own words for the four new ones from `tests/fixtures/languages/`.
import type { Page, Request, TestInfo } from '@playwright/test'
import {
  type Way,
  backBy,
  expect,
  focusBy,
  framed,
  frames,
  keptSettings,
  open,
  padPress,
  padStandIn,
  pressBy,
  reopened,
  screenIs,
  test,
} from '../lib/fixture.ts'
import { builtWithSix, closeSix, names, shellWords, six } from '../lib/six-languages.ts'

test.afterAll(closeSix)

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const languages = (page: Page): Promise<{ fetched: string[]; count: number | null }> =>
  page.evaluate(() => (window['__automata'] as unknown as { languages(): never }).languages())
const count = async (page: Page): Promise<number | null> => (await languages(page)).count
const isTouch = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)
/** The ways this profile drives the game: touch on a phone or tablet, keys and a pad on the computer. */
const waysHere = async (page: Page): Promise<Way[]> => ((await isTouch(page)) ? ['touch'] : ['keys', 'pad'])
const question = (page: Page) => page.locator('.automata-shell .modal [role="dialog"]')
const title = (page: Page) => page.locator('.automata-shell .view h1, .automata-shell .modal h1').first()
const keep = (page: Page, settings: Record<string, unknown>): Promise<unknown> =>
  page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), settings)

/** Opens the Language screen from the menu. */
async function toLanguage(page: Page): Promise<void> {
  await screenIs(page, 'menu')
  await send(page, 'settings')
  await screenIs(page, 'settings')
  await send(page, 'language')
  await screenIs(page, 'language')
}

/** Picks `code` on the Language screen by `way`. */
const nameOf = (code: string): string => names[code] ?? code
const pick = (page: Page, way: Way, code: string): Promise<void> => pressBy(page, way, nameOf(code))

/** Picks `code` and keeps it, by a tap on the question's main button. */
async function pickAndKeep(page: Page, code: string): Promise<void> {
  await page.getByRole('radio', { name: nameOf(code), exact: true }).dispatchEvent('click')
  await expect(question(page)).toBeVisible()
  await question(page).locator('button.primary').dispatchEvent('click')
  await expect(question(page)).toBeHidden()
}

/** Every request for one of the shell's packs or font files, by what it is. */
function watchFiles(page: Page): { seen: string[] } {
  const seen: string[] = []
  page.on('request', (request: Request) => {
    const file = new URL(request.url()).pathname.split('/').at(-1) ?? ''
    const pack = /^_automata-shell-pack_(pt|ja|zh|ko)-[\w-]+\.js$/.exec(file)
    const font = /^(noto-sans-[\w-]+?)-[\w-]{8}\.woff2$/.exec(file)
    if (pack) seen.push(`pack ${pack[1]}`)
    else if (font) seen.push(font[1] ?? file)
  })
  return { seen }
}

/** A picture for the screens page, kept beside the test's results and on its report. */
async function shoot(page: Page, info: TestInfo, name: string): Promise<void> {
  const path = info.outputPath(`${name.replaceAll(/[^\w-]+/g, '-')}.png`)
  await page.screenshot({ path })
  await info.attach(name, { path, contentType: 'image/png' })
}

test('1: picking Español asks "Keep it?", counts down, and keeps it, by each way of this profile', async ({
  page,
  game,
}, info) => {
  await padStandIn(page)
  await open(page, game)
  for (const way of await waysHere(page)) {
    // oxlint-disable no-await-in-loop -- one way after another, on one page
    await toLanguage(page)
    await pick(page, way, 'es')
    await expect(page.getByRole('heading', { name: '¿Seguir en Español?' })).toBeVisible()
    await expect(question(page)).toContainText('Si no eliges, el juego vuelve a English.')
    await expect(question(page).getByRole('button', { name: 'Back to English' })).toBeVisible()
    await shoot(page, info, `keep-question-es-${way}`)
    const first = await count(page)
    expect(first).toBeGreaterThanOrEqual(9)
    await page.waitForTimeout(3000)
    const later = await count(page)
    expect(later).toBeLessThan(first ?? 0)
    await expect(question(page).locator('.count')).toHaveText(String(later))
    await pressBy(page, way, 'Seguir en Español')
    await expect(question(page)).toBeHidden()
    expect((await keptSettings(page))['language']).toBe('es')
    expect((await keptSettings(page))['languageBefore']).toBe('')
    await expect(page.getByRole('heading', { name: 'Idioma' })).toBeVisible()
    // Keys and a pad come back to the row of the language now on.
    if (way !== 'touch')
      await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('lang'))).toBe('es')
    // Back to English for the next way, kept too.
    await pick(page, way, 'en')
    await pressBy(page, way, 'Keep English')
    await expect(page.getByRole('heading', { name: 'Language' })).toBeVisible()
    await backBy(page, way)
    await screenIs(page, 'settings')
    await backBy(page, way)
    // oxlint-enable no-await-in-loop
  }
})

test('1: an arrow pressed in the frame after "Keep it?" is answered keeps its focus; the row is not put back over it', async ({
  page,
  game,
}) => {
  await open(page, game)
  await toLanguage(page)
  await pick(page, 'keys', 'es')
  await expect(question(page)).toBeVisible()
  await focusBy(page, 'keys', 'Seguir en Español')
  // The answer by keys, then an arrow in the same task, before any frame: what the arrow reached must keep the focus.
  const [reached, after] = await page.evaluate(async () => {
    ;(document.activeElement as HTMLElement).click()
    // The question leaves within the task (its microtasks), before the next frame.
    for (let n = 0; n < 50 && document.querySelector('.automata-shell .modal'); n += 1)
      // oxlint-disable-next-line no-await-in-loop -- one microtask at a time, never a frame
      await Promise.resolve()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    // Let go at once, as a person taps: a held arrow repeats after 800 ms, which a slow frame can reach.
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown', bubbles: true }))
    const moved = document.activeElement
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    return [moved, document.activeElement].map((e) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
  })
  expect(reached).toBe('English')
  expect(after).toBe(reached)
})

test('1: left alone, the count runs out and every word of the Language screen is English again', async ({
  page,
  game,
}) => {
  await open(page, game)
  await toLanguage(page)
  const way = (await waysHere(page))[0] ?? 'touch'
  await pick(page, way, 'es')
  await expect(page.getByRole('heading', { name: '¿Seguir en Español?' })).toBeVisible()
  await expect.poll(() => count(page), { timeout: 15_000 }).toBeNull()
  await expect(question(page)).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Language' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Back/ })).toBeVisible()
  expect(await keptSettings(page)).toMatchObject({ language: 'en', languageBefore: '' })
})

test("1: the other button, Escape, a pad's B and the browser's Back each put the language from before back", async ({
  page,
  game,
}) => {
  const touch = test.info().project.name !== 'computer'
  if (!touch) await padStandIn(page)
  await open(page, game)
  await toLanguage(page)
  const answers: [string, () => Promise<unknown>][] = [
    ['the other button', () => question(page).getByRole('button', { name: 'Back to English' }).click()],
    ["the browser's Back", () => page.goBack()],
  ]
  if (!touch) answers.push(['Escape', () => page.keyboard.press('Escape')], ["a pad's B", () => padPress(page, 1)])
  for (const [name, answer] of answers) {
    // oxlint-disable no-await-in-loop -- one answer after another
    await page.getByRole('radio', { name: 'Español', exact: true }).click()
    await expect(page.getByRole('heading', { name: '¿Seguir en Español?' }), name).toBeVisible()
    await answer()
    await expect(question(page), name).toBeHidden()
    await screenIs(page, 'language')
    await expect(page.getByRole('heading', { name: 'Language' }), name).toBeVisible()
    expect((await keptSettings(page))['language'], name).toBe('en')
    // oxlint-enable no-await-in-loop
  }
})

test('3: a reload 3 s into the count starts in the language from before, and asks nothing', async ({ page, game }) => {
  await open(page, game)
  await toLanguage(page)
  await page.getByRole('radio', { name: 'Español', exact: true }).click()
  await expect(page.getByRole('heading', { name: '¿Seguir en Español?' })).toBeVisible()
  await page.waitForTimeout(3000)
  expect(await keptSettings(page)).toMatchObject({ language: 'es', languageBefore: 'en' })
  await page.reload()
  await reopened(page)
  await screenIs(page, 'menu')
  await expect(page.getByRole('button', { name: 'New game', exact: true })).toBeVisible()
  expect(await keptSettings(page)).toMatchObject({ language: 'en', languageBefore: '' })
})

test('edge: the page hidden 2 s into the count and shown 10 s later is back in the language from before', async ({
  page,
  game,
}) => {
  // A hidden page's timers are slowed to one call a second and it draws no frames, as browsers do in the background:
  // a count by timer ticks or frames would then be near 3 s, while a count by the clock is past its 10.
  await page.addInitScript(() => {
    const every = window.setInterval
    window.setInterval = ((run: () => void, ms?: number) => {
      let last = 0
      return every(() => {
        if (document.hidden && performance.now() - last < 1000) return
        last = performance.now()
        run()
      }, ms)
    }) as typeof window.setInterval
    const frame = window.requestAnimationFrame
    window.requestAnimationFrame = (run) =>
      frame((time) => (document.hidden ? window.requestAnimationFrame(run) : run(time)))
  })
  await open(page, game)
  await toLanguage(page)
  await page.getByRole('radio', { name: 'Español', exact: true }).click()
  await page.waitForTimeout(2000)
  const showing = (on: boolean): Promise<void> =>
    page.evaluate((shown) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => !shown })
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => (shown ? 'visible' : 'hidden'),
      })
      document.dispatchEvent(new Event('visibilitychange'))
    }, on)
  await showing(false)
  await page.waitForTimeout(10_000)
  await showing(true)
  await expect(question(page)).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Language' })).toBeVisible()
  expect((await keptSettings(page))['language']).toBe('en')
})

test('5, 6, 14: English fetches no pack and only the Latin letters; Japanese is fetched once, when picked', async ({
  page,
}) => {
  const six6 = await builtWithSix()
  const files = watchFiles(page)
  await open(page, six6.url)
  // Start-up, the menu, the Language screen with "日本語" showing, and play, in English.
  await toLanguage(page)
  await expect(page.getByRole('radio', { name: '日本語', exact: true })).toBeVisible()
  await send(page, 'back')
  await send(page, 'back')
  await screenIs(page, 'menu')
  // The menu's words are in Noto Sans, and the page has it loaded.
  expect(await title(page).evaluate((h1) => getComputedStyle(h1).fontFamily)).toMatch(/^"?Noto Sans"?,/)
  expect(await page.evaluate(() => document.fonts.check('700 20px "Noto Sans"'))).toBe(true)
  await send(page, 'new-game')
  await page.waitForFunction(() => window['__automata'].state().tick > 30)
  expect(files.seen).toEqual(['noto-sans-latin'])
  await send(page, 'pause')
  await send(page, 'main-menu')
  await expect(page.getByRole('heading', { name: 'Leave the game?' })).toBeVisible()
  await send(page, 'ask-yes')

  await toLanguage(page)
  await pickAndKeep(page, 'ja')
  await send(page, 'back')
  await screenIs(page, 'settings')
  await expect(page.getByRole('heading', { name: shellWords('ja')['settings'] ?? 'settings' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '設定' })).toBeVisible()
  expect(files.seen.toSorted()).toEqual(['noto-sans-ja-400', 'noto-sans-ja-700', 'noto-sans-latin', 'pack ja'])
  // A Japanese title names Noto Sans JP right after the list's first family.
  const families = async (): Promise<string[]> =>
    (await title(page).evaluate((h1) => getComputedStyle(h1).fontFamily))
      .split(',')
      .map((family) => family.trim().replaceAll('"', ''))
  expect((await families()).indexOf('Noto Sans JP')).toBe(1)

  // A second pick fetches nothing.
  await send(page, 'language')
  await pickAndKeep(page, 'en')
  await pickAndKeep(page, 'ja')
  expect(files.seen.filter((file) => file !== 'noto-sans-latin')).toHaveLength(3)

  // A reload in Japanese fetches each once, at start-up, and shows no English word first.
  files.seen.length = 0
  await page.addInitScript(() => {
    const words: string[] = []
    Object.assign(window, { wordsSeen: words })
    new MutationObserver(() => words.push(document.querySelector('.automata-shell')?.textContent ?? '')).observe(
      document,
      { subtree: true, childList: true, characterData: true },
    )
  })
  await page.reload()
  await reopened(page)
  await screenIs(page, 'menu')
  await expect(page.getByRole('button', { name: shellWords('ja')['newGame'] ?? 'newGame', exact: true })).toBeVisible()
  expect(files.seen.toSorted()).toEqual(['noto-sans-ja-400', 'noto-sans-ja-700', 'noto-sans-latin', 'pack ja'])
  const seen = await page.evaluate(() => (window as unknown as { wordsSeen: string[] }).wordsSeen.join(' '))
  expect(seen).not.toContain('New game')
})

test('6: with the top contrast level and with the dyslexia-friendly letters, Japanese is still in Noto Sans JP', async ({
  page,
}) => {
  const six6 = await builtWithSix()
  for (const settings of [{ contrast: 2 }, { readableFont: true }]) {
    // oxlint-disable no-await-in-loop -- one setting after another
    await keep(page, { language: 'ja', languagePicked: true, ...settings })
    await open(page, six6.url)
    await screenIs(page, 'menu')
    await send(page, 'settings')
    await screenIs(page, 'settings')
    const families = (await title(page).evaluate((h1) => getComputedStyle(h1).fontFamily))
      .split(',')
      .map((family) => family.trim().replaceAll('"', ''))
    expect(families.indexOf('Noto Sans JP'), JSON.stringify(settings)).toBeGreaterThanOrEqual(1)
    expect(families.indexOf('Noto Sans JP'), JSON.stringify(settings)).toBeLessThanOrEqual(2)
    // oxlint-enable no-await-in-loop
  }
})

const japanesePack = /\/_automata-shell-pack_ja-[\w-]+\.js$/
const japaneseFiles = /\/(_automata-shell-pack_ja-[\w-]+\.js|noto-sans-ja-[\w-]+\.woff2)$/

test('1, 7: a question asked before the pack comes is in Japanese once it comes, and its way back stays English', async ({
  page,
}) => {
  const six6 = await builtWithSix()
  const held = Promise.withResolvers<void>()
  await page.route(japanesePack, async (route) => {
    await held.promise
    await route.continue()
  })
  await open(page, six6.url)
  await toLanguage(page)
  await page.getByRole('radio', { name: '日本語', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Keep 日本語?' })).toBeVisible()
  const before = await count(page)
  held.resolve()
  const ja = shellWords('ja')
  const fill = (name: string, inputs: Record<string, string>): string =>
    Object.entries(inputs).reduce((words, [key, value]) => words.replace(`{${key}}`, value), ja[name] ?? name)
  await expect(question(page).getByRole('heading')).toHaveText(fill('keepLanguage', { language: '日本語' }))
  await expect(question(page).locator('button.primary')).toHaveText(fill('keepLanguageYes', { language: '日本語' }))
  await expect(question(page).getByRole('button', { name: 'Back to English' })).toBeVisible()
  // The count goes on as it was: the words changed, the question did not start again.
  expect(await count(page)).toBeLessThanOrEqual(before ?? 0)
  expect(await count(page)).toBeGreaterThan(0)
})

test('1 (B2-1): a question asked before the pack comes is read aloud once, though its words change when it comes', async ({
  page,
}) => {
  const six6 = await builtWithSix()
  const held = Promise.withResolvers<void>()
  await page.route(japanesePack, async (route) => {
    await held.promise
    await route.continue()
  })
  await keep(page, { narrate: true })
  // A stand-in voice that writes down every line it is given.
  await page.addInitScript(() => {
    const said: string[] = []
    Object.assign(window, { said })
    Object.defineProperty(window, 'speechSynthesis', {
      value: { speak: (line: SpeechSynthesisUtterance) => said.push(line.text), cancel: () => {} },
    })
  })
  const said = (): Promise<string[]> => page.evaluate(() => (window as unknown as { said: string[] }).said)
  const japanese = (shellWords('ja')['keepLanguage'] ?? '').replace('{language}', '日本語')
  const asked = async (): Promise<string[]> =>
    (await said()).filter((line) => line.includes('Keep 日本語?') || line.includes(japanese))
  await open(page, six6.url)
  await toLanguage(page)
  await page.getByRole('radio', { name: '日本語', exact: true }).dispatchEvent('click')
  await expect.poll(async () => (await asked()).length).toBe(1)
  held.resolve()
  await expect(question(page).getByRole('heading')).toHaveText(japanese)
  // The focus moves twice inside the question: each answer is said, the question is not said again.
  const before = (await said()).length
  await question(page).getByRole('button').last().focus()
  await question(page).locator('button.primary').focus()
  await expect.poll(async () => (await said()).length).toBeGreaterThanOrEqual(before + 2)
  expect(await asked(), JSON.stringify(await said())).toHaveLength(1)
})

test('7: while the pack and the letters are held back, the words show at once; once they come, Japanese', async ({
  page,
}) => {
  const six6 = await builtWithSix()
  const held = Promise.withResolvers<void>()
  await page.route(japaneseFiles, async (route) => {
    await held.promise
    await route.continue()
  })
  await open(page, six6.url)
  await toLanguage(page)
  await page.getByRole('radio', { name: '日本語', exact: true }).click()
  // The question is up at once, in the shell's English until the pack comes.
  await expect(page.getByRole('heading', { name: 'Keep 日本語?' })).toBeVisible()
  await question(page).locator('button.primary').click()
  // Leaving the Language screen while the files still load: the game's own words are in Japanese, the shell's English.
  await send(page, 'back')
  await send(page, 'back')
  await screenIs(page, 'menu')
  await expect(page.getByRole('heading', { name: 'テストゲーム' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'New game', exact: true })).toBeVisible()
  held.resolve()
  const newGame = shellWords('ja')['newGame'] ?? ''
  await expect(page.getByRole('button', { name: newGame, exact: true })).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page.getByRole('button', { name: newGame, exact: true })).toBeVisible()
  await page.waitForTimeout(2500)
  await expect(page.getByRole('button', { name: newGame, exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.fonts.check('400 20px "Noto Sans JP"', 'あ'))).toBe(true)
})

test("edge: a pack and letters that fail show English and the device's letters, warn, and are tried again", async ({
  page,
}) => {
  const six6 = await builtWithSix()
  const warned: string[] = []
  page.on('console', (message) => message.type() === 'warning' && warned.push(message.text()))
  const files = watchFiles(page)
  await page.route(japaneseFiles, (route) => route.abort())
  await open(page, six6.url)
  await toLanguage(page)
  await pickAndKeep(page, 'ja')
  await send(page, 'back')
  await screenIs(page, 'settings')
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect.poll(() => warned.filter((line) => line.includes('ja')).length).toBe(3)
  await page.unroute(japaneseFiles)
  await send(page, 'language')
  await pickAndKeep(page, 'en')
  await pickAndKeep(page, 'ja')
  await send(page, 'back')
  await expect(page.getByRole('heading', { name: '設定' })).toBeVisible()
  expect(files.seen.filter((file) => file === 'pack ja').length).toBeGreaterThanOrEqual(2)
  // The letters too: each Japanese font file asked for again, and loaded this time.
  for (const weight of ['400', '700']) {
    expect(files.seen.filter((file) => file === `noto-sans-ja-${weight}`).length, weight).toBeGreaterThanOrEqual(2)
  }
  const loadedJapanese = (): Promise<number> =>
    page.evaluate(
      () =>
        [...document.fonts].filter(
          (font) => font.family.replaceAll('"', '') === 'Noto Sans JP' && font.status === 'loaded',
        ).length,
    )
  await expect.poll(loadedJapanese).toBeGreaterThanOrEqual(1)
})

test('edge: the Latin letters failing at start-up still reach the menu', async ({ page, game }) => {
  await page.route(/noto-sans-latin-[\w-]+\.woff2$/, (route) => route.abort())
  await open(page, game)
  await screenIs(page, 'menu')
})

test('edge: once a language is there, changing language offline fetches nothing', async ({ page, context }) => {
  const six6 = await builtWithSix()
  const files = watchFiles(page)
  await open(page, six6.url)
  await toLanguage(page)
  await pickAndKeep(page, 'ja')
  await pickAndKeep(page, 'es')
  await expect.poll(() => files.seen.includes('noto-sans-ja-700')).toBe(true)
  const before = files.seen.length
  await context.setOffline(true)
  // oxlint-disable-next-line no-await-in-loop -- one pick after another
  for (const code of ['ja', 'en', 'ja']) await pickAndKeep(page, code)
  expect(files.seen.length).toBe(before)
  await context.setOffline(false)
})

test('8: the Language screen with six languages, at each text size and with the dyslexia-friendly letters', async ({
  page,
}, info) => {
  // Twenty-four looks, each a fresh start: more than the minute a single journey gets.
  test.setTimeout(240_000)
  const six6 = await builtWithSix()
  for (const language of six)
    for (const [textSize, readableFont] of [
      [0, false],
      [1, false],
      [2, false],
      [0, true],
    ] as const) {
      // oxlint-disable no-await-in-loop -- one look after another
      const at = `${language}, text ${textSize}${readableFont ? ', dyslexia letters' : ''}`
      await keep(page, { language, languagePicked: true, textSize, readableFont })
      await open(page, six6.url)
      await toLanguage(page)
      await frames(page, 2)
      expect(await languageProblems(page, shellWords(language)['back'] ?? 'Back'), at).toEqual([])
      if (textSize === 0 && !readableFont) await shoot(page, info, `language-screen-${language}`)
      // The question shows its title, count, line and both buttons whole.
      const other = language === 'en' ? 'es' : 'en'
      await page.getByRole('radio', { name: nameOf(other), exact: true }).dispatchEvent('click')
      await expect(question(page)).toBeVisible()
      await frames(page, 2)
      expect(await questionProblems(page), `${at}, the question`).toEqual([])
      if (textSize === 0 && !readableFont) await shoot(page, info, `keep-question-${other}-from-${language}`)
      await question(page).locator('button.primary').dispatchEvent('click')
      // oxlint-enable no-await-in-loop
    }
})

/** The looks a short box is measured at (REVIEW.md Lessons): Normal, Bigger text 2, and that with dyslexia letters. */
const shortLooks = [
  { textSize: 0, readableFont: false },
  { textSize: 2, readableFont: false },
  { textSize: 2, readableFont: true },
] as const
type ShortLook = (typeof shortLooks)[number]
const lookName = ({ textSize, readableFont }: ShortLook): string =>
  `text ${textSize}${readableFont ? ', dyslexia letters' : ''}`

/** Opens the Language screen in `language`, picks `other`, and returns what is wrong with the question it asks. */
async function askIn(
  page: Page,
  url: string,
  [language, other]: readonly [string, string],
  look: ShortLook,
  info: TestInfo,
): Promise<string[]> {
  await keep(page, { language, languagePicked: true, ...look })
  await open(page, url)
  await toLanguage(page)
  if (look.textSize === 0)
    expect(await languageProblems(page, shellWords(language)['back'] ?? 'Back', true), language).toEqual([])
  await page.getByRole('radio', { name: nameOf(other), exact: true }).dispatchEvent('click')
  await expect(question(page)).toBeVisible()
  await frames(page, 2)
  const problems = await questionProblems(page)
  await shoot(page, info, `short-box-keep-question-${other}-from-${language}-${lookName(look)}`)
  await question(page).locator('button.primary').dispatchEvent('click')
  return problems
}

/**
 * Portuguese and Japanese ask for English, and English asks for Japanese: its title took two lines (7-w walk, FAIL 2;
 * the design round's F1 at Bigger 2).
 */
const otherPairs: [string, string][] = [
  ['pt', 'en'],
  ['ja', 'en'],
  ['en', 'ja'],
]

/** Each question asked in English and in Español, and each pair in `more`, at each short-box look; every problem found. */
async function askAll(page: Page, url: string, info: TestInfo, more: [string, string][] = []): Promise<string[]> {
  const found: string[] = []
  const pairs: (readonly [string, string])[] = [['en', 'es'], ['es', 'en'], ...more]
  const asks = shortLooks.flatMap((look) => pairs.map((pair) => ({ look, pair })))
  for (const { look, pair } of asks)
    // oxlint-disable-next-line no-await-in-loop -- one look after another
    for (const problem of await askIn(page, url, pair, look, info))
      found.push(`${pair[0]} asks ${pair[1]}, ${lookName(look)}: ${problem}`)
  return found
}

test("8: in the example's short box (640 by 360, the game's box 212 px), the list and the question fit", async ({
  page,
}, info) => {
  test.setTimeout(240_000)
  const six6 = await builtWithSix()
  await page.setViewportSize({ width: 640, height: 360 })
  const copy = await framed(six6.built, { controlsBanner: true, topBar: {} }, { start: 'own' })
  try {
    expect(await askAll(page, copy.url, info, otherPairs)).toEqual([])
  } finally {
    await copy.close()
  }
})

test('8: in a 640 by 212 page, the question shows both answers whole', async ({ page }, info) => {
  // The walk's stand-in for the example's box, unframed and wider, so the card's words are bigger (7-w walk, FAIL 1;
  // review of #202, Finding 1, at text 2).
  test.setTimeout(240_000)
  const six6 = await builtWithSix()
  await page.setViewportSize({ width: 640, height: 212 })
  expect(await askAll(page, six6.url, info, otherPairs)).toEqual([])
})

test('14: a press on a language puts its words on screen in under 100 ms at the median of 20', async ({
  page,
  game,
}) => {
  test.skip(test.info().project.name !== 'computer', 'timed on the computer profile only')
  await open(page, game)
  await toLanguage(page)
  await pickAndKeep(page, 'es')
  await pickAndKeep(page, 'en')
  const times: number[] = []
  for (let press = 0; press < 20; press += 1) {
    const code = press % 2 === 0 ? 'es' : 'en'
    // oxlint-disable-next-line no-await-in-loop -- one press after another
    const took = await page.evaluate(
      ([name, heading]) =>
        new Promise<number>((done) => {
          const start = performance.now()
          document.querySelector<HTMLElement>(`[role="radio"][lang="${name}"]`)?.click()
          const look = (): void => {
            const shown = document.querySelector('.automata-shell .modal h1')?.textContent?.trim()
            if (shown === heading) done(performance.now() - start)
            else requestAnimationFrame(look)
          }
          look()
        }),
      [code, code === 'es' ? '¿Seguir en Español?' : 'Keep English?'] as const,
    )
    times.push(took)
    // oxlint-disable-next-line no-await-in-loop
    await question(page).locator('button.primary').dispatchEvent('click')
    // oxlint-disable-next-line no-await-in-loop
    await expect(question(page)).toBeHidden()
  }
  const median = times.toSorted((a, b) => a - b)[10] ?? Infinity
  expect(median, times.map((ms) => ms.toFixed(1)).join(', ')).toBeLessThan(100)
})

/**
 * What is wrong with the Language screen as it shows: a name on more than one line, rows that overlap or are under 44
 * px tall, a last row that cannot be scrolled to, or no Back. With `short`, also at least one whole row between the
 * title and Back.
 */
const settled = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
const languageProblems = async (page: Page, back: string, short = false): Promise<string[]> =>
  (await settled(page), page).evaluate(
    ([backWord, isShort]) => {
      const problems: string[] = []
      const rows = [...document.querySelectorAll<HTMLElement>('.automata-shell .view [role="radio"]')]
      if (rows.length === 0) problems.push('no rows')
      let last: DOMRect | undefined
      for (const row of rows) {
        const box = row.getBoundingClientRect()
        const name = row.querySelector('.lbl')
        const range = document.createRange()
        if (name) range.selectNodeContents(name)
        const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)))
        if (lines.size > 1) problems.push(`${row.textContent?.trim()} is on ${lines.size} lines`)
        if (!isShort && box.height < 44) problems.push(`${row.textContent?.trim()} is ${box.height} px tall`)
        if (last && box.top < last.bottom - 0.5) problems.push(`${row.textContent?.trim()} overlaps the row above`)
        last = box
      }
      const lastRow = rows.at(-1)
      lastRow?.scrollIntoView({ block: 'nearest' })
      const list = lastRow?.closest('.items')
      if (lastRow && list) {
        const inside = list.getBoundingClientRect()
        const box = lastRow.getBoundingClientRect()
        if (box.bottom > inside.bottom + 1 || box.top < inside.top - 1) problems.push('the last row cannot be reached')
      }
      const backButton = [...document.querySelectorAll<HTMLElement>('.automata-shell .view button')].find((button) =>
        button.textContent?.trim().endsWith(String(backWord)),
      )
      const backBox = backButton?.getBoundingClientRect()
      if (!backBox || backBox.bottom > innerHeight + 1 || backBox.height < 44) problems.push('Back cannot be reached')
      if (isShort) {
        rows[0]?.scrollIntoView({ block: 'nearest' })
        const heading = document.querySelector('.automata-shell .view h1')?.getBoundingClientRect()
        const whole = rows.some((row) => {
          const box = row.getBoundingClientRect()
          return heading && backBox && box.top >= heading.bottom - 1 && box.bottom <= backBox.top + 1
        })
        if (!whole) problems.push('no whole row shows between the title and Back')
      }
      return problems
    },
    [back, short] as const,
  )

/**
 * What is wrong with the question as it shows: a part (title, count, line, a button) not whole inside the card and the page, words
 * cut at the side, or (`wordsWhole`, for languages written with spaces) a word broken across two lines.
 */
const questionProblems = async (page: Page): Promise<string[]> =>
  (await settled(page), page).evaluate(() => {
    const problems: string[] = []
    const card = document.querySelector('.automata-shell .modal [role="dialog"]')
    const parts = [...(card?.querySelectorAll<HTMLElement>('h1, .count, p.text, button') ?? [])]
    if (parts.length < 5) problems.push(`only ${parts.length} of its 5 parts show`)
    const inCard = card?.getBoundingClientRect()
    for (const part of parts) {
      const box = part.getBoundingClientRect()
      const words = part.textContent?.trim() ?? ''
      if (box.top < -0.5 || box.bottom > innerHeight + 0.5 || box.left < -0.5 || box.right > innerWidth + 0.5)
        problems.push(`"${words}" is not whole on the page`)
      if (inCard && (box.top < inCard.top - 0.5 || box.bottom > inCard.bottom + 0.5))
        problems.push(`"${words}" is not whole in the card`)
      if (part.scrollWidth > part.clientWidth + 1) problems.push(`"${words}" is cut at the side`)
      const text = [...part.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())
      if (!text?.textContent) continue
      let at = 0
      for (const word of text.textContent.split(/\s+/)) {
        const start = text.textContent.indexOf(word, at)
        at = start + word.length
        // Japanese and Chinese may break between any two letters; Korean keeps its words whole, as English does.
        if (!word || /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/.test(word)) continue
        const range = document.createRange()
        range.setStart(text, start)
        range.setEnd(text, at)
        const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)))
        if (lines.size > 1) problems.push(`"${word}" is broken across lines in "${words}"`)
      }
    }
    return problems
  })

/** Opens the game with more settings in its `automata.json`. */
async function openWith(page: Page, game: string, settings: object): Promise<void> {
  await page.route('**/automata.json', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...(await response.json()), ...settings } })
  })
  await open(page, game)
}

test('a language written from right to left turns the page, and another turns it back', async ({ page, game }) => {
  await openWith(page, game, { direction: { es: 'rtl', en: 'ltr' } })
  const root = page.locator('html')
  await expect(root).not.toHaveAttribute('dir')
  await toLanguage(page)
  await pickAndKeep(page, 'es')
  await expect(root).toHaveAttribute('dir', 'rtl')
  await expect(root).toHaveAttribute('lang', 'es')
  await pickAndKeep(page, 'en')
  await expect(root).not.toHaveAttribute('dir')
  await expect(root).toHaveAttribute('lang', 'en')
})

test('the tag touch holds only on a touch device, and debug in no build', async ({ page, game }) => {
  await openWith(page, game, { overrides: { touch: { start: 'play' }, debug: { start: 'menu' } } })
  await screenIs(page, (await isTouch(page)) ? 'play' : 'menu')
})
