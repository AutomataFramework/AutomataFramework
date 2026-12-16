// Step 10a S10a-1d: on a device with no graphics card the game can use, "This game may run slowly on this device" is a
// full-screen page at the start, once, closed by one big OK, never in play; the flashing-lights warning before it is a
// full-screen page in the same look. Each page fills the game's box, its button whole, at every size, text size and
// language, and both are drawn exactly as the owner's mockup boards (the fixtures in `fixtures/notice-modal/`).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page, TestInfo } from '@playwright/test'
import {
  buttonsNow,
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
import { builtWithSix, closeSix, shellWords, six } from '../lib/six-languages.ts'

test.afterAll(closeSix)

type Size = { name: string; viewport: { width: number; height: number }; framed?: number }

const settingsKey = 'automata:test-game:settings'
const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const settled = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
const card = (page: Page) => page.locator('.automata-shell .modal [role=dialog]')
const words = (language: string) => shellWords(language)
/** The settings a device keeps before the game reads them: a fresh device unless `marks` says otherwise. */
const keep = (page: Page, settings: Record<string, unknown>): Promise<unknown> =>
  page.addInitScript(
    ([key, kept]) => {
      if (!sessionStorage.getItem('kept')) localStorage.setItem(key, JSON.stringify(kept))
      sessionStorage.setItem('kept', '1')
    },
    [settingsKey, { languagePicked: true, ...settings }] as const,
  )

/** A picture of the page, kept beside the test's results and on its report, for the screens page. */
async function shoot(page: Page, info: TestInfo, name: string): Promise<void> {
  const path = info.outputPath(`${name.replaceAll(/[^\w-]+/g, '-')}.png`)
  await page.screenshot({ path })
  await info.attach(name, { path, contentType: 'image/png' })
}

/** Answers what comes before the page sought (turn your screen) and waits until a full page shows. */
async function fullPageUp(page: Page): Promise<void> {
  // oxlint-disable no-await-in-loop -- one question at a time, looking after each
  for (let tries = 0; tries < 40; tries += 1) {
    if ((await page.locator('.automata-shell .modal .dialog.full').count()) > 0) return
    const other = page.locator('.automata-shell .modal button.primary')
    if ((await other.count()) > 0) await other.dispatchEvent('click')
    await frames(page, 2)
  }
  // oxlint-enable no-await-in-loop
  throw new Error(
    `No full-screen page showed; the game showed "${await page.evaluate(() => window['__automata'].screen())}".`,
  )
}

/** Opens a copy of the test game shown as an example is (top bar and controls strip), with its own start. */
const asExample = (built: string) => framed(built, { controlsBanner: true, topBar: {} }, { start: 'own' })

/**
 * What is wrong with the full page showing now: it must fill the game's box with nothing of the game or a dimmed layer
 * round it, its button whole, in view and 44 px tall, its words unbroken (Japanese and Chinese break anywhere), and
 * words that do not all fit must scroll in their own area with the fade showing. A notice's words never scroll.
 */
const pageProblems = (page: Page, notice: boolean): Promise<string[]> =>
  page.evaluate((isNotice) => {
    const problems: string[] = []
    const stage = document.querySelector('.automata-shell')?.getBoundingClientRect()
    const modal = document.querySelector('.automata-shell .modal')
    const dialog = modal?.querySelector<HTMLElement>('[role=dialog].full')
    if (!stage || !modal || !dialog) return ['no full page shows']
    const box = dialog.getBoundingClientRect()
    // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page, which has no outer scope to share
    const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1
    if (
      ![
        near(box.left, stage.left),
        near(box.top, stage.top),
        near(box.right, stage.right),
        near(box.bottom, stage.bottom),
      ].every(Boolean)
    )
      problems.push('the page does not fill the game box')
    if (modal.querySelector('.scrim')) problems.push('a dimmed layer is drawn')
    const colour = getComputedStyle(dialog).backgroundColor
    if (colour === 'transparent' || colour.endsWith(', 0)')) problems.push('the game shows through the page')
    const inView = (part: Element): boolean => {
      const r = part.getBoundingClientRect()
      return (
        r.top >= stage.top - 1 && r.bottom <= stage.bottom + 1 && r.left >= stage.left - 1 && r.right <= stage.right + 1
      )
    }
    const button = dialog.querySelector('.items button')
    const list = dialog.querySelector('.items')
    if (!button || !list) return [...problems, 'the page has no button']
    if (!inView(button) || list.scrollHeight > list.clientHeight + 1) problems.push('the button is not whole in view')
    if (button.getBoundingClientRect().height < 44) problems.push('the button is under 44 px tall')
    if (dialog.scrollHeight > dialog.clientHeight + 1) problems.push('the page itself scrolls')
    const area = dialog.querySelector<HTMLElement>('.words')
    const title = dialog.querySelector('h1')
    if (!area || !title) return [...problems, 'the page has no words']
    const hidden = area.scrollHeight - area.clientHeight - area.scrollTop
    if (isNotice && hidden > 6) problems.push('the words do not all show')
    if (isNotice && !inView(title)) problems.push('the title is not whole in view')
    const style = getComputedStyle(area)
    const faded = (style.maskImage || style.webkitMaskImage || 'none') !== 'none'
    if (hidden > 6 && !faded) problems.push('more words are hidden with no fade')
    for (const part of [title, dialog.querySelector('p.text'), button]) {
      if (!part) continue
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT)
      for (let text = walker.nextNode(); text; text = walker.nextNode())
        for (const word of (text.textContent ?? '').matchAll(/\S+/g)) {
          if (/[぀-ヿ㐀-鿿]/.test(word[0])) continue
          const range = document.createRange()
          range.setStart(text, word.index)
          range.setEnd(text, word.index + word[0].length)
          const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top / 4)))
          if (tops.size > 1) problems.push(`"${word[0]}" breaks over two lines`)
        }
    }
    return problems
  }, notice)

/**
 * What is wrong with the screen showing after the pages: every button that shows is whole, its words unbroken, with
 * nothing over it (what is at its middle is the button), and a button outside a scrolling list is whole in view.
 */
async function screenProblems(page: Page, where: string): Promise<string[]> {
  const found = (await buttonsNow(page)).flatMap((button) =>
    button.broken ? [`${where}: "${button.name}" is cut or broken mid-word`] : [],
  )
  const covered = await page.evaluate(() => {
    const stage = document.querySelector('.automata-shell')?.getBoundingClientRect()
    const problems: string[] = []
    for (const button of document.querySelectorAll<HTMLElement>('.automata-shell .view button')) {
      const own = button.getBoundingClientRect()
      const list = button.closest('.items')?.getBoundingClientRect()
      const top = Math.max(own.top, list?.top ?? own.top)
      const bottom = Math.min(own.bottom, list?.bottom ?? own.bottom)
      const name = (button.getAttribute('aria-label') ?? button.textContent ?? '').replace(/[›\s]+/g, ' ').trim()
      if (!list && stage && (own.top < stage.top - 1 || own.bottom > stage.bottom + 1))
        problems.push(`"${name}" is not whole in view`)
      if (bottom - top < 2 || own.width < 2) continue
      const at = document.elementFromPoint(own.left + own.width / 2, (top + bottom) / 2)
      if (!at || !button.contains(at)) problems.push(`"${name}" has something over it`)
    }
    return problems
  })
  return [...found, ...covered.map((problem) => `${where}: ${problem}`)]
}

// Criterion 1: shown once, before the menu, as a page and never a pop-up.
test('1: with no graphics card the page is up before the first screen, closes on OK to the menu, and is not shown after a reload', async ({
  page,
  game,
}) => {
  await noGraphicsCard(page)
  await keep(page, { flashSeen: true })
  await open(page, game, '', 'left')
  await fullPageUp(page)
  await expect(card(page)).toHaveAccessibleName(words('en')['mayRunSlowly'] ?? '')
  await expect(card(page).getByRole('button')).toHaveCount(1)
  await expect(card(page).getByRole('button')).toHaveText(words('en')['ok'] ?? '')
  expect(await page.evaluate(() => window['__automata'].started)).toBe(false)
  await expect(page.locator('.automata-shell .popup')).toHaveCount(0)
  await card(page).getByRole('button').click()
  await expect(card(page)).toHaveCount(0)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await expect(page.locator('.automata-shell')).not.toContainText(words('en')['mayRunSlowly'] ?? '')
  await page.reload()
  await page.waitForFunction(() => window['__automata']?.started === true)
  await frames(page, 10)
  await expect(page.locator('.modal')).toHaveCount(0)
  await expect(page.locator('.automata-shell')).not.toContainText(words('en')['mayRunSlowly'] ?? '')
})

// Criterion 2: a game that starts in play has not started while the page is up; through play, pause, a win and back
// no part of the page holds its words.
test('2: never in play: a game that starts in play waits for OK, and no screen after it holds the words', async ({
  page,
  served,
}) => {
  await noGraphicsCard(page)
  await keep(page, { flashSeen: true })
  const copy = await framed(served.built, {})
  try {
    await open(page, copy.url, '', 'left')
    await fullPageUp(page)
    await frames(page, 10)
    expect(await page.evaluate(() => window['__automata'].screen())).not.toBe('play')
    expect(await page.evaluate(() => window['__automata'].stats().ticks)).toBe(0)
    await card(page).getByRole('button').click()
    await screenIs(page, 'play')
    await page.waitForFunction(() => window['__automata'].stats().ticks > 0)
    const slow = words('en')['mayRunSlowly'] ?? ''
    for (const event of ['pause', 'resume'] as const) {
      // oxlint-disable-next-line no-await-in-loop -- one screen after another
      await send(page, event)
      // oxlint-disable-next-line no-await-in-loop
      await expect(page.locator('.automata-shell')).not.toContainText(slow)
    }
  } finally {
    await copy.close()
  }
})

// Criterion 3: remembered when it is closed, not when it is shown.
test('3: a reload while the page is up shows it again; the mark is set only by the answer', async ({ page, game }) => {
  await noGraphicsCard(page)
  await keep(page, { flashSeen: true })
  await open(page, game, '', 'left')
  await fullPageUp(page)
  const noted = (): Promise<unknown> =>
    page.evaluate(
      (key) => (JSON.parse(localStorage.getItem(key) ?? '{}') as { gpuNoted?: boolean }).gpuNoted,
      settingsKey,
    )
  expect(await noted()).not.toBe(true)
  await page.reload()
  await page.waitForFunction(() => window['__automata']?.ready === true)
  await fullPageUp(page)
  await expect(card(page)).toHaveAccessibleName(words('en')['mayRunSlowly'] ?? '')
  expect(await noted()).not.toBe(true)
  await card(page).getByRole('button').click()
  await expect(card(page)).toHaveCount(0)
  expect(await noted()).toBe(true)
})

// Criterion 7: keys, pad and touch close it; OK has the focus as it opens; after it the menu's first button does (by
// keys or pad); it is read aloud once as a dialog named by its title. The browser's Back gives its safe answer.
const ways = ['Enter', 'Space', 'Escape', 'pad A', 'pad B', 'tap', 'Back'] as const
for (const way of ways)
  test(`7: ${way} closes the page; after it the menu shows${way.startsWith('pad') || way === 'Enter' || way === 'Space' ? ' with its first button focused' : ''}`, async ({
    page,
    game,
  }) => {
    await noGraphicsCard(page)
    await keep(page, { flashSeen: true })
    if (way.startsWith('pad')) await padStandIn(page)
    await open(page, game, '', 'left')
    await fullPageUp(page)
    await expect(card(page)).toHaveAttribute('aria-modal', 'true')
    await expect(page.getByRole('dialog', { name: words('en')['mayRunSlowly'] ?? '' })).toHaveCount(1)
    await expect(card(page).getByRole('button')).toBeFocused()
    if (way === 'Enter' || way === 'Escape') await page.keyboard.press(way)
    else if (way === 'Space') await page.keyboard.press(' ')
    else if (way === 'pad A') await padPress(page, 0)
    else if (way === 'pad B') await padPress(page, 1)
    else if (way === 'tap') await card(page).getByRole('button').dispatchEvent('click')
    else {
      // The browser's Back steps back only after the player's first key or touch, as a browser skips entries before it.
      await page.keyboard.press('Shift')
      await page.goBack()
    }
    await expect(card(page)).toHaveCount(0)
    expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').gpuNoted, settingsKey)).toBe(true)
    await send(page, 'skip')
    await screenIs(page, 'menu')
    if (way !== 'Enter' && way !== 'Space' && !way.startsWith('pad')) return
    await expect(page.locator('.automata-shell .view .items button').first()).toBeFocused()
  })

// Criteria 5 and 6: whole everywhere, and the menu, Settings and pause whole after it, with no filter.
const site: Size = { name: "the Site's 310 by 174 box", viewport: { width: 310, height: 320 }, framed: 174 }
/** A drawn box is the board's box when every edge is within 4 px of it (font rounding between machines). */
const nearBoard = (got: number[] | null, want: number[] | null): boolean =>
  got === null || want === null ? got === want : got.every((value, index) => Math.abs(value - (want[index] ?? 0)) <= 4)

const boxes: (Size & { example?: boolean })[] = [
  { name: '640 by 360', viewport: { width: 640, height: 360 } },
  { name: '360 by 640', viewport: { width: 360, height: 640 } },
  { name: "the example's framed 212 px box", viewport: { width: 640, height: 360 }, example: true, framed: 212 },
  { name: '600 by 212', viewport: { width: 600, height: 212 } },
  { name: '620 by 212', viewport: { width: 620, height: 212 } },
  { ...site, example: true },
  { name: 'the tablet', viewport: { width: 1080, height: 810 } },
  { name: 'the computer', viewport: { width: 1280, height: 720 } },
]
const looks = [
  { name: 'Normal', textSize: 0, readableFont: false },
  { name: 'Bigger text 1', textSize: 1, readableFont: false },
  { name: 'Bigger text 2', textSize: 2, readableFont: false },
  { name: 'the dyslexia letters', textSize: 0, readableFont: true },
]

/** Sets the viewport so the game's own box is `size.framed` tall under the top bar, as the mockup's boards were shot. */
async function fit(page: Page, size: Size): Promise<void> {
  if (!size.framed) return
  const tall = await page.locator('.automata-shell').evaluate((shell) => Math.round(shell.clientHeight))
  if (tall !== size.framed)
    await page.setViewportSize({ width: size.viewport.width, height: size.viewport.height - tall + size.framed })
}

for (const size of boxes)
  for (const language of six)
    test(`5, 6: on ${size.name}, in ${language}, both pages fill the box with their button whole, at Normal, Bigger text 1 and 2 and with the letters, and the menu, Settings and pause are whole after`, async ({
      page,
      served,
    }, info) => {
      test.skip(
        info.project.name === 'small-phone',
        'the sizes are set here; the computer and the tablet (WebKit) run them',
      )
      test.skip(
        info.project.name === 'tablet' && language !== 'en' && language !== 'es',
        'WebKit reads English and Spanish',
      )
      test.setTimeout(240_000)
      await noGraphicsCard(page)
      await page.setViewportSize(size.viewport)
      const game = language === 'en' || language === 'es' ? served : await builtWithSix()
      const copy = size.example ? await asExample(game.built) : undefined
      try {
        const found: string[] = []
        for (const look of looks) {
          const where = `${look.name}`
          // oxlint-disable no-await-in-loop -- one look after another on the same page
          await page.goto(copy?.url ?? game.url)
          await page.evaluate(([key, kept]) => localStorage.setItem(key, JSON.stringify(kept)), [
            settingsKey,
            { language, languagePicked: true, textSize: look.textSize, readableFont: look.readableFont },
          ] as const)
          await page.reload()
          await page.waitForFunction(() => window['__automata']?.ready === true)
          const cover = page.locator('.automata-press-to-start')
          if (await cover.isVisible()) await cover.dispatchEvent('click')
          await fit(page, size)
          for (const [which, notice] of [
            ['the flashing-lights warning', false],
            ['the notice', true],
          ] as const) {
            await fullPageUp(page)
            await settled(page)
            for (const problem of await pageProblems(page, notice)) found.push(`${where}, ${which}: ${problem}`)
            await shoot(page, info, `${size.name} ${language} ${look.name} ${which}`)
            await card(page).locator('.items button').dispatchEvent('click')
          }
          await send(page, 'skip')
          await screenIs(page, 'menu')
          await settled(page)
          found.push(...(await screenProblems(page, `${where}, menu`)))
          await shoot(page, info, `${size.name} ${language} ${look.name} menu`)
          await send(page, 'settings')
          await screenIs(page, 'settings')
          await settled(page)
          found.push(...(await screenProblems(page, `${where}, Settings`)))
          await shoot(page, info, `${size.name} ${language} ${look.name} Settings`)
          await send(page, 'back')
          await send(page, 'new-game')
          await screenIs(page, 'play')
          await send(page, 'pause')
          await screenIs(page, 'pause')
          await settled(page)
          found.push(...(await screenProblems(page, `${where}, pause`)))
          await shoot(page, info, `${size.name} ${language} ${look.name} pause`)
          // oxlint-enable no-await-in-loop
        }
        expect(found).toEqual([])
      } finally {
        await copy?.close()
      }
    })

// Criterion 5, the warning's words in the short boxes: where they do not all fit, the wheel brings the last word into
// view and the fade goes.
test("5: in the Site's 310 by 174 box at Bigger text 2 with the letters, in Spanish, the wheel scrolls the warning's words to the last", async ({
  page,
  served,
}) => {
  test.skip(test.info().project.name !== 'computer', 'a wheel, on the computer')
  await keep(page, { language: 'es', textSize: 2, readableFont: true, gpuNoted: true })
  await page.setViewportSize(site.viewport)
  const copy = await asExample(served.built)
  try {
    await open(page, copy.url, '', 'left')
    await fit(page, site)
    await fullPageUp(page)
    await settled(page)
    const area = card(page).locator('.words')
    const hidden = (): Promise<number> => area.evaluate((one) => one.scrollHeight - one.clientHeight - one.scrollTop)
    expect(await hidden()).toBeGreaterThan(6)
    await area.hover()
    await page.mouse.wheel(0, 1000)
    await expect.poll(hidden).toBeLessThanOrEqual(6)
    const lastWordSeen = await area.evaluate((one) => {
      const text = one.querySelector('p.text')
      const range = document.createRange()
      range.selectNodeContents(text ?? one)
      const rects = [...range.getClientRects()]
      const last = rects.at(-1)
      return last !== undefined && last.bottom <= one.getBoundingClientRect().bottom + 1
    })
    expect(lastWordSeen).toBe(true)
    await expect(area).toHaveCSS('mask-image', 'none')
  } finally {
    await copy.close()
  }
})

// Criterion 11: the mockup's 72 boards, measured. Each page's card, title, second line and button are where the board
// has them (within 4 px), with the same words; the buttons are whole; the words hide what the board's do; and after OK
// the menu shows with the board's focus (on the computer, the menu's first button).
const fixtures = join(fileURLToPath(new URL('../', import.meta.url)), 'fixtures/notice-modal')
type Board = {
  shell: number[]
  card: number[]
  title: number[]
  body: number[] | null
  titleWords: string
  bodyWords: string | null
  button: number[]
  buttonWords: string
  listHides: number
  cardHides: number
  wordsHide: number
  after: { screen: string; focus: string | null }
}
const touchAt = (width: number, height: number) => ({ viewport: { width, height }, isMobile: true, hasTouch: true })
const boardSizes = {
  phoneS: { use: touchAt(640, 360) },
  phoneU: { use: touchAt(360, 640) },
  box: { use: touchAt(640, 360), framed: 212 },
  siteBox: { use: touchAt(310, 320), framed: 174 },
  tablet: { use: touchAt(1080, 810) },
  computer: { use: { viewport: { width: 1280, height: 720 }, isMobile: false, hasTouch: false } },
} as const
const boardLooks = ['en', 'es', 'en2', 'es2', 'en2l', 'es2l'] as const

for (const [sizeName, size] of Object.entries(boardSizes))
  test.describe(`11: the mockup's boards on ${sizeName}`, () => {
    test.use(size.use)
    for (const look of boardLooks)
      for (const which of ['flash', 'full'] as const)
        test(`11: ${which === 'full' ? 'the notice' : 'the flashing-lights warning'} on ${sizeName} in ${look} is drawn where its board has it`, async ({
          page,
          served,
        }) => {
          test.skip(test.info().project.name !== 'computer', 'the boards were shot in Chromium, as this profile runs')
          const board = JSON.parse(readFileSync(join(fixtures, which, `${sizeName}-${look}.json`), 'utf8')) as Board
          const language = look.slice(0, 2)
          await noGraphicsCard(page)
          await keep(page, {
            language,
            flashSeen: which === 'full',
            gpuNoted: which !== 'full',
            textSize: look.includes('2') ? 2 : 0,
            readableFont: look.endsWith('l'),
          })
          const copy = 'framed' in size ? await asExample(served.built) : undefined
          try {
            await open(page, `${copy?.url ?? served.url}`, size.use.hasTouch ? '?touch' : '', 'left')
            const cover = page.locator('.automata-press-to-start')
            if (await cover.isVisible()) await (size.use.hasTouch ? cover.tap() : cover.click())
            if ('framed' in size) await fit(page, { name: sizeName, viewport: size.use.viewport, framed: size.framed })
            await fullPageUp(page)
            await settled(page)
            const drawn = await card(page).evaluate((dialog) => {
              // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page, which has no outer scope to share
              const box = (one: Element): number[] => {
                const r = one.getBoundingClientRect()
                return [r.left, r.top, r.width, r.height].map(Math.round)
              }
              const shell = document.querySelector('.automata-shell') as HTMLElement
              const list = dialog.querySelector('.items') as HTMLElement
              const area = dialog.querySelector('.words') as HTMLElement
              const body = dialog.querySelector('p.text')
              const button = dialog.querySelector('button') as HTMLElement
              return {
                shell: box(shell),
                card: box(dialog),
                title: box(dialog.querySelector('h1') as Element),
                body: body ? box(body) : null,
                titleWords: (dialog.querySelector('h1') as HTMLElement).innerText,
                bodyWords: body ? (body as HTMLElement).innerText : null,
                button: box(button),
                buttonWords: button.innerText,
                listHides: list.scrollHeight - list.clientHeight,
                cardHides: dialog.scrollHeight - dialog.clientHeight,
                wordsHide: area.scrollHeight - area.clientHeight,
                faded: getComputedStyle(area).maskImage !== 'none',
                scrim: document.querySelector('.automata-shell .modal .scrim') !== null,
              }
            })
            expect({
              fills: drawn.card.join() === drawn.shell.join() && board.card.join() === board.shell.join(),
              scrim: drawn.scrim,
              title: nearBoard(drawn.title, board.title),
              body: nearBoard(drawn.body, board.body),
              button: nearBoard(drawn.button, board.button),
              words: [drawn.titleWords, drawn.bodyWords, drawn.buttonWords],
              hides: [drawn.listHides, drawn.cardHides],
              wordsHide: Math.abs(drawn.wordsHide - board.wordsHide) <= 4,
              faded: drawn.faded,
            }).toEqual({
              fills: true,
              scrim: false,
              title: true,
              body: true,
              button: true,
              words: [board.titleWords, board.bodyWords, board.buttonWords],
              hides: [0, 0],
              wordsHide: true,
              faded: board.wordsHide > 6,
            })
            if (which === 'full') expect(board.wordsHide).toBeLessThanOrEqual(6)
            if (size.use.hasTouch) await card(page).getByRole('button').tap()
            else await page.keyboard.press('Enter')
            await page.waitForFunction(() => window['__automata'].screen() === 'menu')
            await settled(page)
            const focus = await page.evaluate(() => {
              const active = document.activeElement as HTMLElement | null
              return active?.tagName === 'BUTTON' ? active.innerText : null
            })
            expect(focus).toBe(size.use.hasTouch ? null : board.after.focus)
          } finally {
            await copy?.close()
          }
        })
  })
