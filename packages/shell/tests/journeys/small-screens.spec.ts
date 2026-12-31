// Step 6, criteria 18 to 20: small screens. A pop-up (the "may run slowly" notice until step 10a made that a
// full-screen page; now a stand-in pop-up, `standInPopup`) sits at the bottom middle and covers no title,
// HUD part, button, on-screen control or Back; the pause button is read aloud as "Pause"; and a menu whose buttons in one
// column would not fit the game's box puts them two to a row after its main button. Each is measured at this profile's
// size, on the small phone held sideways with the top bar and the controls strip on (667 by 375), and in the example's
// short box (640 by 360, the game's box 212 px tall), with the pause screen under the can't-keep-saves notice there.
import type { Page, TestInfo } from '@playwright/test'
import {
  buttonsNow,
  changeFile,
  expect,
  framed,
  frames,
  noticeStays,
  open,
  ownCopy,
  padPress,
  padStandIn,
  reopened,
  screenIs,
  standInPopup,
  test,
  walkTo,
  withSixButtons,
} from '../lib/fixture.ts'
import { builtWithSix, closeSix, shellWords, six } from '../lib/six-languages.ts'

type Size = { name: string; viewport?: { width: number; height: number }; page?: boolean }
type Box = { left: number; top: number; right: number; bottom: number }

const sideways: Size = { name: 'the small phone held sideways', viewport: { width: 667, height: 375 }, page: true }
const shortBox: Size = { name: "the example's 212 px box", viewport: { width: 640, height: 212 } }
const sizes: Size[] = [{ name: "this profile's size" }, sideways, shortBox]
/** The words tests 18 and 20 (E2) look for, in each language they run in. */
const said = {
  en: {
    slow: 'no graphics card',
    close: 'Close',
    saves: "can't keep saves",
    buttons: ['Resume', 'Save', 'Load', 'Settings', 'Main menu'],
  },
  es: {
    slow: 'tarjeta gráfica',
    close: 'Cerrar',
    saves: 'no puede guardar partidas',
    buttons: ['Seguir jugando', 'Guardar', 'Cargar', 'Ajustes', 'Menú principal'],
  },
}

test.afterAll(closeSix)

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const settled = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
const notice = (page: Page) => page.locator('.automata-shell .popup')

/** A picture of the page, kept as a file beside the test's results and on its report, for the screens page. */
async function shoot(page: Page, info: TestInfo, name: string): Promise<void> {
  const path = info.outputPath(`${name.replaceAll(/[^\w-]+/g, '-')}.png`)
  await page.screenshot({ path })
  await info.attach(name, { path, contentType: 'image/png' })
}

/** Keeps these settings before the game reads them. */
const keep = (page: Page, settings: Record<string, unknown>): Promise<unknown> =>
  page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), settings)

/** A device that cannot keep saves from the moment the test says so, as a full device or private browsing. */
const savesRefused = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function setItem(key: string, value: string) {
      if ((window as unknown as { refuse?: boolean }).refuse && key.includes(':save:'))
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      set.call(this, key, value)
    }
  })

/**
 * Opens the game at `size` and answers the start-up questions as a player does, leaving the pop-ups up. With `page`,
 * the game is shown as an example is, with the top bar above it and the controls strip under it.
 */
async function opened(
  page: Page,
  served: { built: string; url: string },
  size: Size,
  {
    query = '',
    notice: kept = false,
    change,
  }: { query?: string; notice?: boolean; change?: (dir: string) => void } = {},
) {
  if (size.viewport) await page.setViewportSize(size.viewport)
  const copy = size.page
    ? await framed(served.built, { controlsBanner: true, topBar: {} }, { start: 'own' })
    : undefined
  if (copy && change) change(copy.dir)
  await open(page, copy?.url ?? served.url, query, 'left')
  // oxlint-disable no-await-in-loop -- one question at a time, looking after each
  for (let tries = 0; tries < 40; tries += 1) {
    const now = await page.evaluate(() => ({
      started: window['__automata'].started,
      screen: window['__automata'].screen(),
      modal: document.querySelector('.automata-shell .modal button.primary') !== null,
    }))
    if (now.started && !now.modal && now.screen !== 'pick-language') break
    if (now.modal) await page.locator('.automata-shell .modal button.primary').click()
    else if (now.screen === 'pick-language') await page.getByRole('button', { name: 'Go on', exact: true }).click()
    await frames(page, 2)
  }
  await frames(page, 2)
  // Where the test is not about the notice, the player closes it.
  if (!kept && (await notice(page).count()) > 0) await notice(page).locator('.close').click()
  // oxlint-enable no-await-in-loop
  return copy
}

/** What the notice covers now, and whether all of it shows whole inside the game's box, its words unbroken. */
const noticeProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const problems: string[] = []
    // oxlint-disable-next-line consistent-function-scoping -- it runs in the page, so it must be written inside it
    const named = (part: Element): string =>
      (part.getAttribute('aria-label') ?? part.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)
    // oxlint-disable-next-line consistent-function-scoping -- it runs in the page, so it must be written inside it
    const meets = (a: Box, b: Box): boolean =>
      a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
    const stage = document.querySelector('.automata-shell')?.getBoundingClientRect()
    const list = document.querySelector('.automata-shell .view .items')?.getBoundingClientRect()
    // A row scrolled out of its list is hidden by the list: only the part of it that shows counts.
    const seen = (part: Element): Box | undefined => {
      const own = part.getBoundingClientRect()
      const inList = list !== undefined && part.closest('.items') !== null
      const top = inList ? Math.max(own.top, list.top) : own.top
      const bottom = inList ? Math.min(own.bottom, list.bottom) : own.bottom
      return bottom - top > 1 && own.width > 0 ? { top, bottom, left: own.left, right: own.right } : undefined
    }
    const parts = document.querySelectorAll(
      '.automata-shell .view h1, .automata-shell .view .eyebrow, .automata-shell .view button, .automata-shell .view .notice, .automata-shell .hud .chip, .automata-shell .touch .pad, .automata-shell .modal button, .automata-shell .replay-bar',
    )
    for (const popup of document.querySelectorAll('.automata-shell .popup')) {
      const box = popup.getBoundingClientRect()
      if (
        stage &&
        (box.top < stage.top - 1 ||
          box.bottom > stage.bottom + 1 ||
          box.left < stage.left - 1 ||
          box.right > stage.right + 1)
      )
        problems.push('the notice is not whole inside the game box')
      for (const part of parts) {
        const shows = seen(part)
        if (shows && meets(box, shows)) problems.push(`the notice covers "${named(part)}"`)
      }
      const words = popup.querySelector('.lbl')
      if (words && words.scrollWidth > words.clientWidth + 1) problems.push('the notice is cut off')
      const walker = document.createTreeWalker(words ?? popup, NodeFilter.SHOW_TEXT)
      for (let text = walker.nextNode(); text; text = walker.nextNode())
        for (const word of (text.textContent ?? '').matchAll(/\S+/g)) {
          // Japanese and Chinese have no spaces and break between any two letters, as their readers expect.
          if (/[\u3040-\u30ff\u3400-\u9fff]/.test(word[0])) continue
          const range = document.createRange()
          range.setStart(text, word.index)
          range.setEnd(text, word.index + word[0].length)
          const tops = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top / 4)))
          if (tops.size > 1) problems.push(`the notice breaks "${word[0]}" over two lines`)
        }
    }
    return problems
  })

for (const size of sizes)
  for (const language of ['en', 'es'] as const)
    test(`18: on ${size.name}, in ${language}, the "may run slowly" notice covers nothing on the menu, Settings, pause and play`, async ({
      page,
      served,
    }, info) => {
      test.setTimeout(120_000)
      await keep(page, { language })
      await standInPopup(page)
      await noticeStays(page)
      const copy = await opened(page, served, size, { query: '?touch', notice: true })
      try {
        // Read aloud once: one polite live region holds it.
        await expect(page.locator('.automata-shell .popups[role=status]')).toContainText(said[language].slow)
        await expect(notice(page)).toHaveCount(1)
        const found: string[] = []
        const look = async (where: string): Promise<void> => {
          await settled(page)
          // Row 6-n: the pop-up is placed again as the page changes round it, so it is in its place at the first read.
          for (const problem of await noticeProblems(page)) found.push(`${where}: ${problem}`)
          await shoot(page, info, `${size.name} ${language} ${where}`)
        }
        await send(page, 'skip')
        await screenIs(page, 'menu')
        await look('menu')
        await send(page, 'settings')
        await screenIs(page, 'settings')
        await look('Settings')
        await send(page, 'back')
        await send(page, 'new-game')
        await screenIs(page, 'play')
        await expect(page.locator('.automata-shell .touch .pad').first()).toBeVisible()
        await look('play')
        // The pause button can be pressed while the notice shows: a press where it is drawn reaches it.
        await page.locator('.automata-shell [data-action=pause]').click()
        await screenIs(page, 'pause')
        await look('pause')
        expect(found).toEqual([])
        // It still closes by its own button.
        await notice(page).getByRole('button', { name: said[language].close, exact: true }).click()
        await expect(notice(page)).toHaveCount(0)
      } finally {
        await copy?.close()
      }
    })

// Row 6-n: the pop-ups were placed by a loop that measured the page every frame, pop-up or none. Now they are placed
// when something changes round them, and with none showing they read nothing of the page's layout.
test('6-n: with no pop-up showing, the pop-ups read no layout over 30 frames, on the menu and in play', async ({
  page,
  game,
}) => {
  await page.addInitScript(() => {
    const reads = { count: 0 }
    Object.assign(window, { popupReads: reads })
    const read = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = function getBoundingClientRect(this: Element) {
      if (this === document.querySelector('.automata-shell .popups')?.parentElement) reads.count += 1
      return read.call(this)
    }
  })
  await open(page, game)
  const idleReads = async (): Promise<number> => {
    await expect(page.locator('.automata-shell .popup')).toHaveCount(0)
    const before = await page.evaluate(() => (window as unknown as { popupReads: { count: number } }).popupReads.count)
    await frames(page, 30)
    return (
      (await page.evaluate(() => (window as unknown as { popupReads: { count: number } }).popupReads.count)) - before
    )
  }
  await send(page, 'skip')
  await screenIs(page, 'menu')
  expect(await idleReads()).toBe(0)
  await send(page, 'new-game')
  await screenIs(page, 'play')
  expect(await idleReads()).toBe(0)
})

test('19: in play the pause button is read aloud as "Pause", in Spanish "Pausa"; the pause screen is still "Paused"', async ({
  page,
  game,
}) => {
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await expect(page.locator('.automata-shell [data-action=pause]')).toHaveAccessibleName('Pause')
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await screenIs(page, 'pause')
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  // The words follow a change of language at once.
  await page.evaluate(() => {
    const key = 'automata:test-game:settings'
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? '{}'), language: 'es' }))
  })
  await page.reload()
  await reopened(page)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await expect(page.locator('.automata-shell [data-action=pause]')).toHaveAccessibleName('Pausa')
})

/** Wins the test game: catches its three stars. */
async function win(page: Page): Promise<void> {
  // oxlint-disable no-await-in-loop -- the stars are caught one after another
  for (const [score, [x, y]] of [
    [1, [300, 160]],
    [2, [420, 250]],
    [3, [520, 90]],
  ] as const) {
    await walkTo(page, x, y)
    await page.waitForFunction(
      (n) => window['__automata'].state().game.score >= n || window['__automata'].state().outcome !== null,
      score,
    )
  }
  // oxlint-enable no-await-in-loop
  await screenIs(page, 'win')
}

for (const size of [sideways, shortBox])
  for (const language of ['en', 'es'])
    test(`20: on ${size.name}, in ${language}, every button of the menu, pause and win screens shows whole without scrolling`, async ({
      page,
      served,
    }, info) => {
      test.setTimeout(120_000)
      await keep(page, { language, textSize: 0, readableFont: false })
      const copy = await opened(page, served, size)
      try {
        const found: string[] = []
        const look = async (where: string): Promise<void> => {
          await settled(page)
          for (const button of await buttonsNow(page)) {
            if (!button.seen) found.push(`${where}: "${button.name}" is not all in view`)
            if (button.broken) found.push(`${where}: "${button.name}" is cut or broken mid-word`)
          }
          await shoot(page, info, `${size.name} ${language} ${where}`)
        }
        await send(page, 'skip')
        await screenIs(page, 'menu')
        await look('menu')
        await send(page, 'new-game')
        await screenIs(page, 'play')
        await send(page, 'pause')
        await screenIs(page, 'pause')
        await look('pause')
        await send(page, 'resume')
        await win(page)
        await look('win')
        await send(page, 'main-menu')
        await screenIs(page, 'menu')
        await look('menu with Continue')
        expect(found).toEqual([])
      } finally {
        await copy?.close()
      }
    })

test("20: at this profile's size a menu keeps one column", async ({ page, game }) => {
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'new-game')
  await send(page, 'pause')
  await screenIs(page, 'pause')
  await settled(page)
  const buttons = await buttonsNow(page)
  expect(new Set(buttons.map((button) => button.left)).size).toBe(1)
  expect(new Set(buttons.map((button) => button.top)).size).toBe(buttons.length)
})

const focused = (page: Page): Promise<string> =>
  page.evaluate(() => (document.activeElement?.textContent ?? '').replace(/[›\s]+/g, ' ').trim())

for (const way of ['keys', 'pad'] as const)
  test(`20: with the buttons two to a row, Up and Down walk them in reading order and Left and Right stay in a row, by ${way}`, async ({
    page,
    served,
  }) => {
    if (way === 'pad') await padStandIn(page)
    const copy = await opened(page, served, sideways)
    try {
      const press = async (direction: 'up' | 'down' | 'left' | 'right'): Promise<void> => {
        if (way === 'pad') return padPress(page, { up: 12, down: 13, left: 14, right: 15 }[direction])
        const key = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[direction]
        return page.keyboard.press(key)
      }
      await send(page, 'skip')
      await send(page, 'new-game')
      await send(page, 'pause')
      await screenIs(page, 'pause')
      await settled(page)
      const rows = await buttonsNow(page)
      // Resume keeps a full row; the four after it pair up.
      expect(rows[0]?.name).toBe('Resume')
      // Two buttons share a row when their tops are within a pixel or so (a row can fall between whole pixels).
      const sameRow = (one: number, other: number): boolean =>
        Math.abs((rows[one]?.top ?? 0) - (rows[other]?.top ?? 0)) < 2
      expect([sameRow(1, 2), sameRow(3, 4), sameRow(0, 1), sameRow(2, 3)]).toEqual([true, true, false, false])
      expect(rows[1]?.top).toBeGreaterThan(rows[0]?.top ?? 0)
      const order: string[] = []
      // oxlint-disable no-await-in-loop -- one press at a time, looking after each
      for (let step = 0; step < 5; step += 1) {
        await press('down')
        order.push(await focused(page))
      }
      expect(order).toEqual(['Resume', 'Save', 'Load', 'Settings', 'Main menu'])
      for (const [direction, after] of [
        ['up', 'Settings'],
        ['up', 'Load'],
        ['left', 'Save'],
        ['left', 'Save'],
        ['right', 'Load'],
        ['right', 'Load'],
        ['up', 'Save'],
        ['up', 'Resume'],
        ['right', 'Resume'],
      ] as const) {
        await press(direction)
        expect(await focused(page), `after ${direction}`).toBe(after)
      }
      // oxlint-enable no-await-in-loop
      expect(await page.evaluate(() => document.activeElement?.matches(':focus-visible'))).toBe(true)
    } finally {
      await copy?.close()
    }
  })

test('20: a pressed button shows no focus ring; one reached by a key does', async ({ page, served }) => {
  const copy = await opened(page, served, sideways)
  try {
    await send(page, 'skip')
    await screenIs(page, 'menu')
    await settled(page)
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    await screenIs(page, 'settings')
    await send(page, 'back')
    await screenIs(page, 'menu')
    await settled(page)
    expect(await page.evaluate(() => document.querySelector('.automata-shell :focus-visible'))).toBeNull()
    await page.keyboard.press('ArrowDown')
    expect(await page.evaluate(() => document.activeElement?.matches(':focus-visible'))).toBe(true)
  } finally {
    await copy?.close()
  }
})

for (const language of ['en', 'es'] as const)
  test(`20 (E2): in the example's 212 px box, in ${language}, the pause screen under the can't-keep-saves notice shows its title, the notice and the whole of Resume, and every other button is reached`, async ({
    page,
    served,
  }, info) => {
    const [resume, ...others] = said[language].buttons
    await keep(page, { language })
    await savesRefused(page)
    await opened(page, served, shortBox)
    await send(page, 'skip')
    await send(page, 'new-game')
    await screenIs(page, 'play')
    await page.evaluate(() => Object.assign(window, { refuse: true }))
    await walkTo(page, 300, 160)
    await page.waitForFunction(() => window['__automata'].state().game.score >= 1)
    await page.keyboard.press('Escape')
    await screenIs(page, 'pause')
    await expect(page.getByRole('alert')).toContainText(said[language].saves)
    await settled(page)
    await shoot(page, info, `pause under the notice ${language}`)
    const inView = (selector: string): Promise<boolean> =>
      page.evaluate((chosen) => {
        const box = document.querySelector(chosen)?.getBoundingClientRect()
        return box !== undefined && box.height > 0 && box.top >= -1 && box.bottom <= innerHeight + 1
      }, selector)
    expect(await inView('.automata-shell .view h1')).toBe(true)
    expect(await inView('.automata-shell .view .notice')).toBe(true)
    const buttons = await buttonsNow(page)
    expect(buttons[0]).toMatchObject({ name: resume, seen: true })
    // Each of the others, reached by the arrows, scrolls whole into view under the notice.
    if ((await focused(page)) !== resume) await page.keyboard.press('ArrowDown')
    expect(await focused(page)).toBe(resume)
    // oxlint-disable no-await-in-loop -- one press at a time, looking after each
    for (const name of others) {
      await page.keyboard.press('ArrowDown')
      await settled(page)
      expect(await focused(page)).toBe(name)
      // Asked until it holds, not read once: on a busy WebKit runner one read could land before the list had scrolled
      // the reached button whole into view (flaky record 2026-12-16-small-screens-settings-in-view-tablet).
      await expect
        .poll(async () => (await buttonsNow(page)).find((button) => button.name === name)?.seen, {
          message: `${name} is all in view once reached`,
        })
        .toBe(true)
    }
    // oxlint-enable no-await-in-loop
  })

test('5-e: a scrolled list under 6em tall has no top fade, so the top and bottom fades never meet over its row', async ({
  page,
  served,
}, info) => {
  // A box short enough that the Sound screen's list is under 6em tall. (It was the 212 px box with the notice up under
  // the screen; the notice now steps beside a screen that needs the whole box, so the list there is taller.)
  await opened(page, served, { name: 'a 180 px box', viewport: { width: 640, height: 180 } })
  for (const event of ['skip', 'settings', 'sound']) await send(page, event) // oxlint-disable-line no-await-in-loop
  await screenIs(page, 'sound')
  await settled(page)
  const list = page.locator('.automata-shell .view .items')
  const fades = (): Promise<{ tall: number; em: number; mask: string; scrolled: number }> =>
    list.evaluate((node) => {
      const style = getComputedStyle(node)
      return {
        tall: node.clientHeight,
        em: parseFloat(style.fontSize),
        mask: style.maskImage || style.webkitMaskImage,
        scrolled: node.scrollTop,
      }
    })
  await list.evaluate((node) => node.scrollBy({ top: 30, behavior: 'instant' }))
  await frames(page, 3)
  const now = await fades()
  await shoot(page, info, 'short list scrolled')
  expect(now.tall, 'the list is under 6em tall here').toBeLessThan(6 * now.em)
  expect(now.scrolled).toBeGreaterThan(6)
  // A top fade starts the mask at clear: rgba(0, 0, 0, 0) or transparent.
  expect(now.mask).not.toMatch(/^linear-gradient\((rgba\(0, 0, 0, 0\)|transparent)/)
})

// Gauntlet round 2, B6: mockup board 1 draws the computer's Sound screen with all five rows and Back at once.
for (const language of ['en', 'es'])
  test(`9 (B6): on a computer (1280 by 720), in ${language}, the Sound screen shows all five rows and Back whole, with no fade`, async ({
    page,
    served,
  }, info) => {
    await keep(page, { language })
    await opened(page, served, { name: 'computer', viewport: { width: 1280, height: 720 } })
    for (const event of ['skip', 'settings', 'sound']) await send(page, event) // oxlint-disable-line no-await-in-loop
    await screenIs(page, 'sound')
    await settled(page)
    await frames(page, 3)
    const view = await page.evaluate(() => {
      const list = document.querySelector('.automata-shell .view .items')
      const items = list?.getBoundingClientRect()
      const back = document.querySelector('.automata-shell .view .back')?.getBoundingClientRect()
      const rows = [...document.querySelectorAll('.automata-shell .view .items > .item')].map((row) => {
        const box = row.getBoundingClientRect()
        return items !== undefined && box.top >= items.top - 1 && box.bottom <= items.bottom - 9
      })
      return {
        rows,
        fades: list?.classList.contains('more') === true,
        backSeen: back !== undefined && back.top >= 0 && back.bottom <= innerHeight + 1,
      }
    })
    await shoot(page, info, `computer sound ${language}`)
    expect(view.rows, 'each row shows whole above the list edge').toEqual([true, true, true, true, true])
    expect(view.fades, 'nothing is hidden under a fade').toBe(false)
    expect(view.backSeen, 'Back is in view').toBe(true)
  })

// Gauntlet E2 (criteria 18 and 20): in the example's frame (640 by 360, with the top bar and the controls strip, the
// game's box 212 px tall) with the "may run slowly" notice up, every button of the menu, pause and win shows whole
// without scrolling, and the notice covers none of them, nor any title or Back. A menu with a line under its title too.
// The menu says what the game is in a line under its title, as an example's menu does.
const described = (dir: string): void =>
  changeFile(dir, 'screens/menu.json', (menu) => ({
    ...menu,
    items: [{ type: 'text', words: 'easierSays' }, ...(menu['items'] as unknown[])],
  }))
const framedBox: Size = { name: "the example's framed 212 px box", viewport: { width: 640, height: 360 }, page: true }
for (const language of ['en', 'es'])
  test(`20 (E2): in the example's framed 212 px box with the notice up, in ${language}, every button of the menu, pause and win shows whole without scrolling`, async ({
    page,
    served,
  }, info) => {
    test.setTimeout(120_000)
    await keep(page, { language, textSize: 0, readableFont: false })
    await standInPopup(page)
    await noticeStays(page)
    const copy = await opened(page, served, framedBox, { notice: true, change: described })
    try {
      expect(await page.locator('.automata-shell').evaluate((stage) => Math.round(stage.clientHeight))).toBe(212)
      await expect(notice(page)).toHaveCount(1)
      const found: string[] = []
      const look = async (where: string): Promise<void> => {
        await settled(page)
        await frames(page, 2)
        for (const button of await buttonsNow(page)) {
          if (!button.seen) found.push(`${where}: "${button.name}" is not all in view`)
          if (button.broken) found.push(`${where}: "${button.name}" is cut or broken mid-word`)
        }
        const scrolled = await page.evaluate(() => {
          const list = document.querySelector('.automata-shell .view .items')
          return list ? list.scrollHeight - list.clientHeight > 1 : false
        })
        if (scrolled) found.push(`${where}: the list scrolls`)
        for (const problem of await noticeProblems(page)) found.push(`${where}: ${problem}`)
        await shoot(page, info, `framed 212 ${language} ${where}`)
      }
      await send(page, 'skip')
      await screenIs(page, 'menu')
      await look('menu')
      await send(page, 'new-game')
      await screenIs(page, 'play')
      await send(page, 'pause')
      await screenIs(page, 'pause')
      await look('pause')
      await send(page, 'resume')
      await win(page)
      await look('win')
      await send(page, 'main-menu')
      await screenIs(page, 'menu')
      await look('menu with Continue')
      await expect(notice(page)).toHaveCount(1)
      expect(found).toEqual([])
    } finally {
      await copy?.close()
    }
  })

// Review I1 of Gauntlet E2: beside a screen the notice is a column only where it fits whole. At Bigger text, or in a box
// a little narrower than the example's, the notice sits below the screen or waits if it would cover Back.
const thinSides: { name: string; size: Size; textSize: number }[] = [
  { name: 'the framed 212 px box at Bigger text 1', size: framedBox, textSize: 1 },
  { name: 'the framed 212 px box at Bigger text 2', size: framedBox, textSize: 2 },
  { name: 'a 600 by 212 box', size: { name: '600 by 212', viewport: { width: 600, height: 212 } }, textSize: 0 },
  { name: 'a 620 by 212 box', size: { name: '620 by 212', viewport: { width: 620, height: 212 } }, textSize: 0 },
]
for (const { name, size, textSize } of thinSides)
  for (const language of six)
    test(`20 (E2, I1): in ${name}, in ${language}, the pop-up stays clear of menu, Settings and pause buttons and can be closed on pause`, async ({
      page,
      served,
    }, info) => {
      test.setTimeout(120_000)
      await keep(page, { language, textSize, readableFont: false })
      await standInPopup(page)
      await noticeStays(page)
      // English and Spanish are the test game's own; the other four need the copy that lists all six.
      const game = language === 'en' || language === 'es' ? served : await builtWithSix()
      const copy = await opened(page, game, size, { notice: true })
      try {
        const found: string[] = []
        const look = async (where: string): Promise<void> => {
          await settled(page)
          await frames(page, 2)
          await expect(notice(page)).toHaveCount(1)
          if (await notice(page).isVisible()) {
            for (const problem of await noticeProblems(page)) found.push(`${where}: ${problem}`)
          } else {
            expect(where, 'only Settings can run out of room').toBe('Settings')
            expect((await buttonsNow(page))[0]?.seen, 'waiting leaves room for the first row').toBe(true)
          }
          await shoot(page, info, `${name} ${language} ${where}`)
        }
        await send(page, 'skip')
        await screenIs(page, 'menu')
        await look('menu')
        await send(page, 'settings')
        await screenIs(page, 'settings')
        await look('Settings')
        await page.locator('.automata-shell .view .back').click()
        await screenIs(page, 'menu')
        await send(page, 'new-game')
        await screenIs(page, 'play')
        await send(page, 'pause')
        await screenIs(page, 'pause')
        await look('pause')
        expect(found).toEqual([])
        await notice(page)
          .getByRole('button', { name: shellWords(language)['close'] ?? 'Close', exact: true })
          .click()
        await expect(notice(page)).toHaveCount(0)
      } finally {
        await copy?.close()
      }
    })

test('10c-n (i): a pop-up still showing at replay start sits clear of the bar', async ({ page, served }, info) => {
  await standInPopup(page)
  await noticeStays(page)
  await opened(page, served, { name: "this profile's size" }, { notice: true })
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await win(page)
  await expect(notice(page)).toBeVisible()
  await send(page, 'watch-replay')
  await expect(page.locator('.replay-bar')).toBeVisible()
  await frames(page, 4)
  await expect(notice(page)).toBeVisible()
  await shoot(page, info, 'pop-up at replay start')
  expect(await noticeProblems(page)).toEqual([])
})

// Step 7 design round F3: with six languages "Pick your language" is taller than the box, and its "Go on" sat at the
// bottom of the scrolling list, out of sight. A list screen's main button is pinned under the list, so only the rows
// scroll and the button is whole in view on opening, at every text setting and size.
const computerFramed: Size = {
  name: 'a computer with the top bar and strip',
  viewport: { width: 1280, height: 720 },
  page: true,
}
const upright: Size = { name: 'a small phone held upright', viewport: { width: 360, height: 640 } }
const sidewaysPlain: Size = { name: 'a small phone held sideways', viewport: { width: 640, height: 360 } }
const textSettings = [
  { name: 'Normal text', textSize: 0, readableFont: false },
  { name: 'Bigger text 2', textSize: 2, readableFont: false },
  { name: 'dyslexia letters', textSize: 0, readableFont: true },
]
for (const size of [computerFramed, upright, sidewaysPlain, framedBox])
  for (const { name, textSize, readableFont } of textSettings)
    for (const language of ['en', 'es', 'ja'])
      test(`7-d F3: on ${size.name}, at ${name}, in ${language}, "Pick your language" with six languages shows its main button whole without scrolling`, async ({
        page,
      }, info) => {
        test.setTimeout(120_000)
        await keep(page, { language, textSize, readableFont, languagePicked: false })
        const game = await builtWithSix()
        if (size.viewport) await page.setViewportSize(size.viewport)
        const copy = size.page
          ? await framed(game.built, { controlsBanner: true, topBar: {} }, { start: 'own' })
          : undefined
        try {
          await open(page, copy?.url ?? game.url, '', 'left')
          // A question that comes first (turn your screen) is answered; "Pick your language" is left up.
          // oxlint-disable no-await-in-loop -- one question at a time, looking after each
          for (let tries = 0; tries < 40; tries += 1) {
            const modal = page.locator('.automata-shell .modal button.primary')
            if ((await modal.count()) > 0) await modal.first().dispatchEvent('click')
            else if ((await page.evaluate(() => window['__automata'].screen())) === 'pick-language') break
            await frames(page, 2)
          }
          // oxlint-enable no-await-in-loop
          await screenIs(page, 'pick-language')
          await settled(page)
          await frames(page, 2)
          const goOn = shellWords(language)['goOn'] ?? 'Go on'
          const seen = await page
            .locator('.automata-shell .view button')
            .filter({ hasText: goOn })
            .evaluate((button) => {
              const own = button.getBoundingClientRect()
              const inside = (box: DOMRect): boolean =>
                own.top >= box.top - 1 &&
                own.bottom <= box.bottom + 1 &&
                own.left >= box.left - 1 &&
                own.right <= box.right + 1
              const stage = document.querySelector('.automata-shell')?.getBoundingClientRect()
              const card = button.closest('.screen')?.getBoundingClientRect()
              const list = button.closest('.items')
              // A button in a list that scrolls is whole only when the list shows all of it, with nothing hidden under it.
              const listShowsIt =
                list === null || (inside(list.getBoundingClientRect()) && list.scrollHeight <= list.clientHeight + 1)
              const top = document.elementFromPoint(own.left + own.width / 2, own.top + own.height / 2)
              return {
                inStage: stage !== undefined && inside(stage),
                inCard: card !== undefined && inside(card),
                listShowsIt,
                onTop: top !== null && button.contains(top),
              }
            })
          await shoot(page, info, `pick language ${size.name} ${name} ${language}`)
          expect(seen, `"${goOn}" is whole in view on opening`).toEqual({
            inStage: true,
            inCard: true,
            listShowsIt: true,
            onTop: true,
          })
          // All six languages are still there to pick: the rows scroll above the button.
          await expect(page.locator('.automata-shell .view [role="radio"]')).toHaveCount(6)
        } finally {
          await copy?.close()
        }
      })

for (const language of ['en', 'es'] as const)
  test(`10c-menu: every menu button fits from 200 to 300 px in 10 px steps in ${language}`, async ({
    page,
    served,
  }, info) => {
    await keep(page, { language, textSize: 0, readableFont: false })
    const copy = await ownCopy(served.built)
    try {
      described(copy.dir)
      await opened(page, { ...served, url: copy.url }, upright)
      await send(page, 'skip')
      await screenIs(page, 'menu')
      await settled(page)
      // oxlint-disable no-await-in-loop -- measure each size after layout has settled
      for (let height = 200; height <= 300; height += 10) {
        await page.setViewportSize({ width: 360, height })
        await frames(page, 4)
        const buttons = await buttonsNow(page)
        expect(buttons).toHaveLength(3)
        expect(buttons.map((button) => button.name)).toContain(language === 'en' ? 'Settings' : 'Ajustes')
        expect(await page.locator('.automata-shell').evaluate((stage) => stage.clientHeight)).toBe(height)
        expect
          .soft(
            buttons.filter((button) => !button.seen || button.broken),
            `${height} px`,
          )
          .toEqual([])
        const list = page.locator('.automata-shell .view .items')
        await expect(page.locator('.automata-shell .view .scroll-bar')).toBeHidden()
        expect
          .soft(await list.evaluate((node) => node.scrollHeight - node.clientHeight), `${height} px`)
          .toBeLessThanOrEqual(1)
        if (height === 260) await shoot(page, info, `menu at 260 px in ${language}`)
      }
      // oxlint-enable no-await-in-loop
    } finally {
      await copy.close()
    }
  })

/** Compare the same strip before and after scrolling. A transparent thumb or a mask over empty space changes no pixels. */
async function checkScrollBar(page: Page): Promise<void> {
  const list = page.locator('.automata-shell .view .items')
  const track = page.locator('.automata-shell .view .scroll-bar')
  await expect(track).toBeVisible()
  const room = await list.evaluate((node) => ({
    right: node.getBoundingClientRect().right,
    top: node.getBoundingClientRect().top,
    height: node.clientHeight,
    width: node.clientWidth,
    outer: Math.round(node.getBoundingClientRect().width),
    total: node.scrollHeight,
  }))
  expect(room.width).toBe(room.outer)
  expect(room.total).toBeGreaterThan(room.height)
  const thumb = track.locator('div')
  const start = await thumb.evaluate((node) => {
    const { right, top, width, height } = node.getBoundingClientRect()
    return { right, top, width, height }
  })
  expect(Math.abs(start.right - room.right)).toBeLessThan(1)
  expect(Math.abs(start.top - room.top)).toBeLessThan(1)
  expect(start.width).toBeGreaterThanOrEqual(3)
  expect(start.width).toBeLessThanOrEqual(6)
  expect(Math.abs(start.height - room.height ** 2 / room.total)).toBeLessThan(1)
  const before = await track.screenshot({ scale: 'css' })
  await list.evaluate((node) => {
    node.scrollTop = node.scrollHeight
  })
  await frames(page, 3)
  const bottom = await thumb.evaluate((node) => node.getBoundingClientRect().bottom)
  expect(Math.abs(bottom - room.top - room.height)).toBeLessThan(2)
  const after = await track.screenshot({ scale: 'css' })
  const changed = await page.evaluate(
    async (pictures) => {
      const [first, last] = await Promise.all(
        pictures.map(async (picture) => {
          const image = new Image()
          image.src = 'data:image/png;base64,' + picture
          await image.decode()
          const canvas = document.createElement('canvas')
          canvas.width = image.width
          canvas.height = image.height
          const context = canvas.getContext('2d')!
          context.drawImage(image, 0, 0)
          return context.getImageData(0, 0, image.width, image.height).data
        }),
      )
      if (!first || !last) throw new Error('Missing scroll bar picture')
      let count = 0
      for (let index = 0; index < first.length; index += 4)
        if (Math.abs((first[index + 1] ?? 0) - (last[index + 1] ?? 0)) >= 64) count += 1
      return count
    },
    [before.toString('base64'), after.toString('base64')] as const,
  )
  expect(changed, 'the moving thumb contrasts with the track').toBeGreaterThan(
    Math.min(start.height, room.height - start.height),
  )
}

for (const language of ['en', 'es'])
  for (const textSize of [0, 1, 2])
    test(`10-cue: Settings and Accessibility draw a scroll bar in the framed 212 px box in ${language} at text size ${textSize}`, async ({
      page,
      served,
    }, info) => {
      await keep(page, { language, textSize, readableFont: textSize === 2 })
      const copy = await opened(page, served, framedBox)
      try {
        await send(page, 'skip')
        // oxlint-disable no-await-in-loop -- each screen opens from the one before
        for (const screen of ['settings', 'accessibility']) {
          await send(page, screen)
          await screenIs(page, screen)
          await page.evaluate(() => document.fonts.ready)
          await settled(page)
          await frames(page, 3)
          await shoot(page, info, `${screen} ${language} text ${textSize}`)
          await checkScrollBar(page)
        }
        // oxlint-enable no-await-in-loop
      } finally {
        await copy?.close()
      }
    })

// Step 10, review I1: in the example's 212 px box at Bigger text 2 with the letters, a short list still says there is
// more below it: its foot fades in a small band (0.44em; review I4), since a touch screen's scroll bar is hidden.
test('10-cue: in the framed 212 px box at Bigger text 2 with the letters, Settings says more is below', async ({
  page,
  served,
}) => {
  await keep(page, { language: 'en', textSize: 2, readableFont: true })
  const copy = await opened(page, served, framedBox)
  await send(page, 'skip')
  await send(page, 'settings')
  await screenIs(page, 'settings')
  await frames(page, 3)
  const list = await page.locator('.automata-shell .view .items').evaluate((node) => {
    const style = getComputedStyle(node)
    return {
      hidden: node.scrollHeight - node.clientHeight,
      mask: style.maskImage === 'none' ? style.webkitMaskImage : style.maskImage,
      band: style.getPropertyValue('--fade').trim(),
    }
  })
  expect(list.hidden, 'rows are hidden below').toBeGreaterThan(6)
  expect(list.mask, 'the foot fades').toMatch(/(rgba\(0, 0, 0, 0\)|transparent)\)$/)
  expect(parseFloat(list.band), 'a 0.44em band').toBe(0.44)
  await copy?.close()
})

// Step 10 design round I2: the finished screen after a win says "Next episode: <name>" on one line, as the mockup draws
// it, so at Bigger text 2 with the letters its one button, Main menu, is whole in view, in the example's 212 px box and
// on a small phone held upright. Standard refuses episode two (not in the edition); Ultimate reaches episode three,
// which is coming soon. Upright, the example's picture on a small phone is 360 by 203.
const uprightPicture: Size = { name: "an upright phone's 360 by 203 picture", viewport: { width: 360, height: 203 } }
const refusals = [
  { edition: 'standard', reason: 'not in this edition' },
  { edition: 'ultimate', reason: 'coming soon' },
]
for (const size of [framedBox, uprightPicture])
  for (const { edition, reason } of refusals)
    for (const language of ['en', 'es'])
      test(`10-d I2: on ${size.name}, at Bigger text 2 with the letters, in ${language}, "${reason}" shows Main menu whole`, async ({
        page,
        served,
      }, info) => {
        test.setTimeout(120_000)
        await keep(page, { language, textSize: 2, readableFont: true })
        // The start-up questions are answered at the profile's own size; they are not this test's subject.
        const copy = await opened(
          page,
          served,
          { name: size.name, ...(size.page ? { page: true } : {}) },
          { query: `?edition=${edition}` },
        )
        if (size.viewport) await page.setViewportSize(size.viewport)
        try {
          await send(page, 'skip')
          await screenIs(page, 'menu')
          await send(page, 'new-game')
          await screenIs(page, 'play')
          // Ultimate plays on into episode two, so its next screen is episode three's.
          const ends = edition === 'ultimate' ? 2 : 1
          // oxlint-disable no-await-in-loop -- one episode after the other
          for (let end = 1; end <= ends; end += 1) {
            await send(page, 'win')
            await screenIs(page, 'win')
            await send(page, 'next')
            await screenIs(page, 'next')
            if (end < ends) {
              await send(page, 'next-episode')
              await screenIs(page, 'play')
            }
          }
          // oxlint-enable no-await-in-loop
          await settled(page)
          await frames(page, 2)
          await shoot(page, info, `next ${size.name} ${edition} ${language}`)
          const name = shellWords(language)['mainMenu'] ?? 'Main menu'
          const button = page.locator('.automata-shell .view button').filter({ hasText: name })
          await expect(button).toHaveCount(1)
          // Whole inside the card and the game's box, out of the list's fading foot, its label on one line, and the
          // thing a finger at its middle lands on.
          const seen = await button.evaluate((node) => {
            const box = node.getBoundingClientRect()
            const within = (outer: DOMRect | undefined): boolean =>
              outer !== undefined &&
              box.top >= outer.top - 1 &&
              box.bottom <= outer.bottom + 1 &&
              box.left >= outer.left - 1 &&
              box.right <= outer.right + 1
            const label = node.querySelector('.lbl') ?? node
            const lines = new Set([...label.getClientRects()].map((r) => Math.round(r.top / 4))).size
            const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
            return {
              inCard: within(node.closest('section')?.getBoundingClientRect()),
              inBox: within(document.querySelector('.automata-shell')?.getBoundingClientRect()),
              // The list's fade is drawn over the list's own box: the button keeps out of it.
              underFade: ((list) => list !== undefined && box.top < list.bottom - 1 && box.bottom > list.top + 1)(
                document.querySelector('.automata-shell .view .items')?.getBoundingClientRect(),
              ),
              oneLine: lines === 1,
              landsOnIt: hit !== null && node.contains(hit),
            }
          })
          expect(seen).toEqual({ inCard: true, inBox: true, underFade: false, oneLine: true, landsOnIt: true })
          // In the example's box every line of words is whole too, with nothing to scroll (review I1). The upright
          // 360 by 203 picture is shorter still: there a finger scrolls the words above the button (row 10-cue).
          if (size === framedBox) {
            const words = await page.locator('.automata-shell .view .items').evaluate((list) => {
              const room = list.getBoundingClientRect()
              return {
                // The shell's own "more below" mark starts past 6 px (the list's foot room for the focus ring).
                hidden: list.scrollHeight - list.clientHeight > 6,
                cut: [...list.querySelectorAll('p')]
                  .filter((line) => {
                    const box = line.getBoundingClientRect()
                    return box.top < room.top - 1 || box.bottom > room.bottom + 1
                  })
                  .map((line) => line.textContent ?? ''),
              }
            })
            expect(words).toEqual({ hidden: false, cut: [] })
          } else {
            await checkScrollBar(page)
            await expect(button).toBeInViewport({ ratio: 1 })
          }
        } finally {
          await copy?.close()
        }
      })

// Step 10c design round I1: in play a pop-up that cannot sit whole without meeting a HUD chip, Pause or a touch control
// waits, hidden and held, for the next screen, wherever it was placed (above or between the controls too, not only in
// the side column). One that fits still shows: the first case is the guard that the fix does not hide it everywhere.
const popupCases: { name: string; size: Size; language: 'en' | 'es'; big: boolean; six: boolean; shows: boolean }[] = [
  { name: 'a 640 by 360 phone, one button', size: sidewaysPlain, language: 'en', big: false, six: false, shows: true },
  // The arc (the arc mockup) leaves the pop-up room beside six buttons: it shows, meeting nothing.
  { name: 'a 640 by 360 phone, six buttons', size: sidewaysPlain, language: 'es', big: true, six: true, shows: true },
  { name: 'a 360 by 640 phone, six buttons', size: upright, language: 'en', big: true, six: true, shows: true },
  {
    name: "the example's framed 212 px box, one button",
    size: framedBox,
    language: 'es',
    big: true,
    six: false,
    shows: false,
  },
]
for (const { name, size, language, big, six: sixButtons, shows } of popupCases)
  test(`10c-d I1: on ${name}, in ${language}${big ? ' at Bigger text 2 with the letters' : ''}, a pop-up in play ${shows ? 'shows, meeting' : 'waits rather than meet'} no HUD chip, Pause or control`, async ({
    page,
    served,
  }) => {
    test.setTimeout(120_000)
    await keep(page, {
      language,
      ...(big ? { textSize: 2, readableFont: true } : { textSize: 0, readableFont: false }),
    })
    await standInPopup(page)
    await noticeStays(page)
    const buttons = sixButtons ? await withSixButtons(served.built) : undefined
    const copy = await opened(page, buttons ? { built: served.built, url: buttons.url } : served, size, {
      query: '?touch',
      notice: true,
    })
    try {
      await send(page, 'skip')
      await send(page, 'new-game')
      await screenIs(page, 'play')
      await expect(page.locator('.automata-shell .touch .pad').first()).toBeVisible()
      await settled(page)
      // The pop-up finds its place at the next frame: read it as drawn.
      await frames(page, 2)
      await expect(notice(page)).toHaveCount(1)
      const seen = await page.evaluate(() => {
        const popup = document.querySelector('.automata-shell .popup') as Element
        const box = popup.getBoundingClientRect()
        const parts = document.querySelectorAll('.automata-shell .hud .chip, .automata-shell .touch .pad')
        const met = [...parts]
          .filter((part) => {
            const r = part.getBoundingClientRect()
            return r.width > 0 && box.left < r.right && r.left < box.right && box.top < r.bottom && r.top < box.bottom
          })
          .map((part) => part.getAttribute('aria-label') ?? part.className)
        const pause = [...parts].some((part) => part.matches('[data-part=system-bar]'))
        return { shows: getComputedStyle(popup).visibility !== 'hidden', met, pause }
      })
      expect(seen.pause, 'Pause is among what is read').toBe(true)
      expect(seen.shows, `the pop-up shows, where it meets: ${seen.met.join(', ') || 'nothing'}`).toBe(shows)
      if (seen.shows) expect(seen.met, 'what the pop-up covers').toEqual([])
    } finally {
      await copy?.close()
      await buttons?.close()
    }
  })
