// Step 10a S10a-1d: what the notice-page journeys share: the settings a device keeps, how a full page is waited for and
// measured, the boxes and looks the pages are checked in, and the criteria 5 and 6 tests, which run in two files so no
// browser piece takes them all.
import type { Page, TestInfo } from '@playwright/test'
import { buttonsNow, expect, framed, frames, noGraphicsCard, screenIs, test } from './fixture.ts'
import { builtWithSix, shellWords } from './six-languages.ts'

export type Size = { name: string; viewport: { width: number; height: number }; framed?: number }

export const settingsKey = 'automata:test-game:settings'
export const send = (page: Page, event: string): Promise<void> =>
  page.evaluate((e) => window['__automata'].send(e), event)
export const settled = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
export const card = (page: Page) => page.locator('.automata-shell .modal [role=dialog]')
export const words = (language: string) => shellWords(language)
/** The settings a device keeps before the game reads them: a fresh device unless `marks` says otherwise. */
export const keep = (page: Page, settings: Record<string, unknown>): Promise<unknown> =>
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
export async function fullPageUp(page: Page): Promise<void> {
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
export const asExample = (built: string) => framed(built, { controlsBanner: true, topBar: {} }, { start: 'own' })

/**
 * What is wrong with the full page showing now: it must fill the game's box with nothing of the game or a dimmed layer
 * round it, its button whole, in view and 44 px tall, its words unbroken (Japanese and Chinese break anywhere), and
 * words that do not all fit must scroll in their own area with the fade showing. A notice's words never scroll.
 */
export const pageProblems = (page: Page, notice: boolean): Promise<string[]> =>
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
    const buttons = [...dialog.querySelectorAll('.items button')]
    const list = dialog.querySelector('.items')
    if (!buttons.length || !list) return [...problems, 'the page has no button']
    for (const [index, button] of buttons.entries()) {
      if (!inView(button) || list.scrollHeight > list.clientHeight + 1) problems.push('the button is not whole in view')
      const bounds = button.getBoundingClientRect()
      if (bounds.height < 44) problems.push('the button is under 44 px tall')
      const previous = buttons[index - 1]?.getBoundingClientRect()
      if (previous && previous.bottom > bounds.top && previous.right > bounds.left)
        problems.push('the answers overlap or are out of order')
    }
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
    for (const part of [title, dialog.querySelector('p.text'), ...buttons]) {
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

export const site: Size = { name: "the Site's 310 by 174 box", viewport: { width: 310, height: 320 }, framed: 174 }
/** A drawn box is the board's box when every edge is within 4 px of it (font rounding between machines). */
export const nearBoard = (got: number[] | null, want: number[] | null): boolean =>
  got === null || want === null ? got === want : got.every((value, index) => Math.abs(value - (want[index] ?? 0)) <= 4)

export const boxes: (Size & { example?: boolean })[] = [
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
export async function fit(page: Page, size: Size): Promise<void> {
  if (!size.framed) return
  const tall = await page.locator('.automata-shell').evaluate((shell) => Math.round(shell.clientHeight))
  if (tall !== size.framed)
    await page.setViewportSize({ width: size.viewport.width, height: size.viewport.height - tall + size.framed })
}

/** The name of the criteria 5 and 6 test for one size and language. The spec files call `test`, so CI finds them. */
export const sizeTitle = (size: Size, language: string): string =>
  `5, 6: on ${size.name}, in ${language}, both pages fill the box with their button whole, at Normal, Bigger text 1 and 2 and with the letters, and the menu, Settings and pause are whole after`

/**
 * Criteria 5 and 6 for one size and language: both pages fill the box with their button whole, at Normal, Bigger text
 * 1 and 2 and with the letters, and the menu, Settings and pause are whole after.
 */
export const sizeCase =
  (size: Size & { example?: boolean }, language: string) =>
  async ({ page, served }: { page: Page; served: { built: string; url: string } }, info: TestInfo): Promise<void> => {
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
      // A known gap, the same on `main` (3825629): in the Site's box the Portuguese menu and pause cut "Configurações"
      // at every text size. Named here so it is seen, and this check fails once the gap is gone (reported for a queue row).
      const gap = size.name === site.name && language === 'pt'
      const isGap = (problem: string): boolean =>
        gap && /(menu|pause): "Configurações" is cut or broken mid-word$/.test(problem)
      if (gap) expect(found.some(isGap), 'the known gap is still there').toBe(true)
      expect(found.filter((problem) => !isGap(problem))).toEqual([])
    } finally {
      await copy?.close()
    }
  }
