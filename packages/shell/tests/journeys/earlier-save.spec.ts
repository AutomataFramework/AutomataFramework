// Step 10, criteria 5 to 7 and the edge cases (spec `2026-12-16-step-10-episodes-and-editions-design.md`): a damaged
// save says so, and when the save before it is kept, the shell offers it, from "Your saves" and from Continue. The
// saves are written into the browser's storage before the page opens: a good save in the slot's earlier key
// (`automata:<game>:save:<slot>:before`, as core's README names it) and a half-written save in the slot itself.
import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import {
  type Way,
  backBy,
  changeFile,
  expect,
  frames,
  open,
  ownCopy,
  padPress,
  padStandIn,
  pressBy,
  reopened,
  screenIs,
  test,
} from '../lib/fixture.ts'

const old = JSON.parse(
  readFileSync(new URL('../fixtures/saves/test-game-version-1.json', import.meta.url), 'utf8'),
) as Record<string, unknown> & { state: { game: Record<string, unknown> } }
/** Today's first moment: both saves stay on today, so the card reads "Saved Today" just after midnight too. */
const todayStarts = new Date().setHours(0, 0, 0, 0)
const earlierAt = Math.max(Date.now() - 5 * 60_000, todayStarts)
/** The save before the newest: a good one, with its own stars, made five minutes ago (or at midnight, if sooner). */
const earlierText = JSON.stringify({
  ...old,
  id: 'test-game-auto',
  savedAt: earlierAt,
  state: { ...old.state, game: { ...old.state.game, score: 2 } },
})
/** The newest save, half-written: the page closed while it was being kept. */
const newerText = JSON.stringify({
  ...old,
  savedAt: Math.max(Date.now() - 60_000, earlierAt + 1),
  state: { ...old.state, game: { score: 3 } },
})
const damagedText = newerText.slice(0, Math.floor(newerText.length / 2))
const key = (slot: string) => `automata:test-game:save:${slot}`

type Seed = Record<string, string>
/** Writes the saves before the page opens, once per test (a reload keeps what the page did since). */
async function seed(page: Page, keys: Seed): Promise<void> {
  await page.addInitScript((all) => {
    if (sessionStorage.getItem('seeded') === '1') return
    sessionStorage.setItem('seeded', '1')
    for (const [name, text] of Object.entries(all)) localStorage.setItem(name, text)
  }, keys)
}
/** The Autosave damaged, with the save before it kept. */
const damagedAuto: Seed = { [key('auto')]: damagedText, [`${key('auto')}:before`]: earlierText }

/** Every save key the game uses, as text (null when it holds nothing). */
const stored = (page: Page): Promise<Record<string, string | null>> =>
  page.evaluate(() =>
    Object.fromEntries(
      ['auto', '1', '2', '3'].flatMap((slot) => {
        const name = `automata:test-game:save:${slot}`
        return [
          [name, localStorage.getItem(name)],
          [`${name}:before`, localStorage.getItem(`${name}:before`)],
        ]
      }),
    ),
  )
const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const card = (page: Page, name: string) =>
  page.locator('.automata-shell .view button.item.save').filter({ hasText: new RegExp(`^\\s*${name}\\b`) })
const wordsOf = async (page: Page, name: string): Promise<string> =>
  ((await card(page, name).textContent()) ?? '').replace(/\s+/g, ' ').trim()
const question = (page: Page) => page.getByRole('dialog')

/** A copy of the test game whose menu's Continue is the shell's own: it loads the newest save at once. */
async function continueIsShells(built: string): Promise<{ dir: string; url: string; close(): Promise<void> }> {
  const copy = await ownCopy(built)
  changeFile(copy.dir, 'screens/flow.json', (flow) => {
    const screens = flow['screens'] as Record<string, { on: Record<string, string> }>
    delete screens['menu']?.on['continue']
    return flow
  })
  return copy
}

/** Answers the question showing the way `way` does: its main button pressed, or "Not now" (Back on a pad or keys). */
async function answer(page: Page, way: Way, yes: boolean): Promise<void> {
  await expect(question(page)).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
  if (yes) return pressBy(page, way, 'Load the earlier save')
  if (way === 'touch') return pressBy(page, way, 'Not now')
  return backBy(page, way)
}

/** Reads the question showing: its title, its words and its buttons, the main one first. */
async function asked(
  page: Page,
): Promise<{ title: string; body: string; detail: string; buttons: string[]; main: string }> {
  await expect(question(page)).toBeVisible()
  return page.evaluate(() => {
    const modal = document.querySelector('.automata-shell .modal') as HTMLElement
    // oxlint-disable-next-line consistent-function-scoping -- it runs in the page, so it must be written inside it
    const text = (part: Element | null | undefined): string => (part?.textContent ?? '').replace(/\s+/g, ' ').trim()
    return {
      title: text(modal.querySelector('h1, h2, [role=heading]')),
      body: text(modal.querySelector('p.text')),
      detail: text(modal.querySelector('p.detail')),
      buttons: [...modal.querySelectorAll('button')].map((button) => text(button)),
      main: text(modal.querySelector('button.primary')),
    }
  })
}

/** The answers stay in view even when the question needs to scroll in a short frame. */
async function layout(page: Page) {
  return question(page).evaluate((dialog) => {
    const body = dialog.querySelector('p.text')!
    const detail = dialog.querySelector('p.detail')!
    const list = dialog.querySelector('.items')!
    const time = document.createRange()
    const text = detail.firstChild!
    time.setStart(text, text.textContent!.search(/\d/))
    time.setEnd(text, text.textContent!.trimEnd().length)
    const bounds = dialog.getBoundingClientRect()
    const style = getComputedStyle(dialog)
    const answers = [...list.querySelectorAll('button')].map((button) => {
      const box = button.getBoundingClientRect()
      return {
        top: box.top,
        bottom: box.bottom,
        height: box.height,
        left: box.left,
        right: box.right,
        visible: document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest('button') === button,
        opacity: getComputedStyle(button).opacity,
      }
    })
    return {
      below: detail.getBoundingClientRect().top >= body.getBoundingClientRect().bottom,
      weight: Number.parseFloat(getComputedStyle(detail).fontWeight),
      color: getComputedStyle(detail).color,
      words: style.color,
      lines: new Set([...time.getClientRects()].map((rect) => rect.top)).size,
      mask: getComputedStyle(list).maskImage,
      opacity: getComputedStyle(list).opacity,
      top: Math.max(0, bounds.top, list.getBoundingClientRect().top),
      bottom: Math.min(innerHeight, bounds.bottom, list.getBoundingClientRect().bottom),
      left: Math.max(0, bounds.left + Number.parseFloat(style.paddingLeft)),
      right: Math.min(innerWidth, bounds.right - Number.parseFloat(style.paddingRight)),
      answers,
    }
  })
}

const looks = [
  { name: 'normal', textSize: 0, readableFont: false, contrast: 0 },
  { name: 'bt2', textSize: 2, readableFont: false, contrast: 0 },
  { name: 'bt2-dyslexia', textSize: 2, readableFont: true, contrast: 0 },
  { name: 'contrast-1', textSize: 0, readableFont: false, contrast: 1 },
  { name: 'contrast-2', textSize: 0, readableFont: false, contrast: 2 },
]
for (const language of ['en', 'es'])
  for (const { name, ...look } of looks)
    test(`the damaged-save question stacks both whole answers in ${language} at ${name}`, async ({
      page,
      game,
    }, info) => {
      await seed(page, { ...damagedAuto, 'automata:test-game:settings': JSON.stringify({ language, ...look }) })
      await open(page, game)
      await send(page, 'skip')
      await send(page, 'continue')
      await screenIs(page, 'saves')
      await send(page, 'slot-auto')
      const shown = await asked(page)
      expect(shown.body).toBe(language === 'en' ? 'Load the save from before it?' : '¿Cargar la anterior?')
      expect(shown.detail).toMatch(language === 'en' ? /^Saved Today \d/ : /^Hoy \d/)
      expect(shown.buttons).toEqual(language === 'en' ? ['Load the earlier save', 'Not now'] : ['Cargarla', 'Ahora no'])
      const shell = page.locator('.automata-shell')
      await expect(shell).toHaveClass(new RegExp(`text-${look.textSize}\\b`))
      await expect(shell).toHaveClass(new RegExp(`contrast-${look.contrast}\\b`))
      expect(await shell.evaluate((node) => node.classList.contains('readable'))).toBe(look.readableFont)
      await page.evaluate(() => document.fonts.ready)
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
      // oxlint-disable no-await-in-loop -- measure the same open question after each resize
      for (const [width, height] of [
        [360, 640],
        [360, 255],
        [640, 360],
        [640, 212],
      ] as const) {
        await page.setViewportSize({ width, height })
        await frames(page, 3)
        const at = `${width}x${height}-${language}-${name}`
        if (info.project.name === 'computer') await page.screenshot({ path: info.outputPath(`${at}.png`) })
        const box = await layout(page)
        expect(box.below, at).toBe(true)
        expect(box.weight, at).toBeGreaterThanOrEqual(600)
        expect(box.color, at).toBe(box.words)
        expect(box.lines, at).toBe(1)
        expect(box.mask, at).toBe('none')
        expect(box.opacity, at).toBe('1')
        expect(box.answers, at).toHaveLength(2)
        let above = box.top
        for (const button of box.answers) {
          expect(button.top, at).toBeGreaterThanOrEqual(above)
          expect(button.bottom, at).toBeLessThanOrEqual(box.bottom)
          expect(button.height, at).toBeGreaterThanOrEqual(44)
          expect(button.left, at).toBeCloseTo(box.left, 1)
          expect(button.right, at).toBeCloseTo(box.right, 1)
          expect(button.visible, at).toBe(true)
          expect(button.opacity, at).toBe('1')
          above = button.bottom
        }
      }
      // oxlint-enable no-await-in-loop
    })

const ways: Way[] = ['touch', 'keys', 'pad']
for (const way of ways) {
  test(`6: by ${way}, a damaged Autosave offers the save before it from "Your saves", and yes plays it`, async ({
    page,
    game,
  }) => {
    test.skip(way === 'touch' && test.info().project.use.hasTouch !== true, 'this profile has no touch screen')
    if (way === 'pad') await padStandIn(page)
    await seed(page, damagedAuto)
    await open(page, game)
    await send(page, 'skip')
    await pressBy(page, way, 'Continue')
    await screenIs(page, 'saves')
    // 5: the card says why, and that an earlier save is kept; it can be pressed, with the dashed box and its bin.
    expect(await wordsOf(page, 'Autosave')).toBe('Autosave This save is damaged. An earlier save is kept.')
    await expect(card(page, 'Autosave')).toBeEnabled()
    await expect(card(page, 'Autosave').locator('.empty-box')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Delete Autosave', exact: true })).toHaveCount(1)
    await pressBy(page, way, 'Autosave')
    const shown = await asked(page)
    expect(shown.title).toBe('Autosave is damaged')
    expect(shown.body).toBe('Load the save from before it?')
    expect(shown.detail).toMatch(/^Saved Today /)
    expect(shown.main).toBe('Load the earlier save')
    expect(shown.buttons).toEqual(['Load the earlier save', 'Not now'])
    // Nothing is read from the network before the question, and a page closed on it changed nothing.
    const before = await stored(page)
    await answer(page, way, true)
    await screenIs(page, 'play')
    const after = await stored(page)
    expect(after[key('auto')]).toBe(earlierText)
    expect(after[`${key('auto')}:before`]).toBeNull()
    expect(before[key('auto')]).toBe(damagedText)
    const loaded = await page.evaluate(() => window['__automata'].loaded)
    expect(await page.evaluate(() => window['__automata'].state().game.score)).toBe(2)

    // The save put back is the save as it was written: loaded again after a reload, from pause so the menu's ready
    // pick plays no part, its state hash is the same. Paused first, so leaving the page does not autosave.
    await send(page, 'pause')
    await screenIs(page, 'pause')
    await page.reload()
    await reopened(page)
    await send(page, 'skip')
    await send(page, 'new-game')
    await screenIs(page, 'play')
    await frames(page, 5)
    await send(page, 'pause')
    await send(page, 'load')
    await screenIs(page, 'saves')
    expect(await wordsOf(page, 'Autosave')).toMatch(/^Autosave Stars 2 · /)
    await send(page, 'slot-auto')
    expect((await asked(page)).title).toBe('Load Autosave?')
    await send(page, 'ask-yes')
    await screenIs(page, 'play')
    expect(await page.evaluate(() => window['__automata'].loaded)).toBe(loaded)
  })

  test(`6: by ${way}, "Not now" changes nothing and gives the focus back to the card`, async ({ page, game }) => {
    test.skip(way === 'touch' && test.info().project.use.hasTouch !== true, 'this profile has no touch screen')
    if (way === 'pad') await padStandIn(page)
    await seed(page, damagedAuto)
    await open(page, game)
    await send(page, 'skip')
    await send(page, 'continue')
    await screenIs(page, 'saves')
    const before = await stored(page)
    await pressBy(page, way, 'Autosave')
    await answer(page, way, false)
    await expect(question(page)).toHaveCount(0)
    await screenIs(page, 'saves')
    expect(await stored(page)).toEqual(before)
    if (way !== 'touch')
      await expect
        .poll(() => page.evaluate(() => document.activeElement?.textContent?.replace(/\s+/g, ' ').trim()))
        .toMatch(/^Autosave This save is damaged/)
  })
}

test('6: Continue asks the same question; the menu’s ready pick never hands a damaged save over', async ({
  page,
  served,
}) => {
  const copy = await continueIsShells(served.built)
  await seed(page, damagedAuto)
  await open(page, copy.url)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  // The menu made its likely pick ready while it showed (step 9): Continue still asks first.
  await frames(page, 30)
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
  await pressBy(page, 'keys', 'Continue')
  expect((await asked(page)).title).toBe('Autosave is damaged')
  // "Not now" leaves the menu as it was, with the focus on Continue.
  const before = await stored(page)
  await answer(page, 'keys', false)
  await screenIs(page, 'menu')
  expect(await stored(page)).toEqual(before)
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent?.trim())).toBe('Continue')
  // Yes plays the earlier save.
  await pressBy(page, 'keys', 'Continue')
  await answer(page, 'keys', true)
  await screenIs(page, 'play')
  expect(await page.evaluate(() => window['__automata'].state().game.score)).toBe(2)
  expect((await stored(page))[key('auto')]).toBe(earlierText)
  await copy.close()
})

test('6: play not saved asks "Load Autosave?" first, then the damaged question', async ({ page, game }) => {
  await seed(page, damagedAuto)
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await frames(page, 5)
  await send(page, 'pause')
  await send(page, 'load')
  await screenIs(page, 'saves')
  await pressBy(page, 'keys', 'Autosave')
  expect((await asked(page)).title).toBe('Load Autosave?')
  await send(page, 'ask-yes')
  expect((await asked(page)).title).toBe('Autosave is damaged')
  await send(page, 'ask-yes')
  await screenIs(page, 'play')
  expect(await page.evaluate(() => window['__automata'].state().game.score)).toBe(2)
})

test('5, 6: a damaged save with nothing earlier says so, cannot be played, asks nothing, and Continue is gone', async ({
  page,
  game,
  served,
}) => {
  const copy = await continueIsShells(served.built)
  await seed(page, { [key('auto')]: damagedText })
  await open(page, copy.url)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  // The only save cannot be played, so the menu offers no Continue, and sent by hand it does nothing.
  await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0)
  await send(page, 'continue')
  await frames(page, 5)
  await expect(question(page)).toHaveCount(0)
  await screenIs(page, 'menu')
  await copy.close()
  // The test game's own list shows its card dimmed, with its bin; sent by hand, it asks nothing.
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'continue')
  await screenIs(page, 'saves')
  expect(await wordsOf(page, 'Autosave')).toBe('Autosave This save is damaged.')
  await expect(card(page, 'Autosave')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Delete Autosave', exact: true })).toHaveCount(1)
  await send(page, 'slot-auto')
  await frames(page, 5)
  await expect(question(page)).toHaveCount(0)
  expect((await stored(page))[key('auto')]).toBe(damagedText)
})

test('6: deleting a damaged save asks first, then both it and its earlier save are gone', async ({ page, served }) => {
  const copy = await continueIsShells(served.built)
  await seed(page, damagedAuto)
  await open(page, copy.url)
  await send(page, 'skip')
  // The copy's menu has no list of its own, so the list is opened from pause.
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await send(page, 'pause')
  await send(page, 'load')
  await screenIs(page, 'saves')
  await pressBy(page, 'keys', 'Delete Autosave')
  expect((await asked(page)).title).toBe('Delete Autosave?')
  await send(page, 'ask-yes')
  await expect.poll(() => wordsOf(page, 'Autosave')).toBe('Autosave Empty')
  const after = await stored(page)
  expect(after[key('auto')]).toBeNull()
  expect(after[`${key('auto')}:before`]).toBeNull()
  // After a reload nothing is offered, and Continue is gone: it was the only save.
  await page.reload()
  await reopened(page)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0)
  await copy.close()
})

test('6: saving over a damaged slot asks first; the slot then holds the new save, and its earlier save stays', async ({
  page,
  game,
}) => {
  await seed(page, {
    [key('1')]: damagedText,
    [`${key('1')}:before`]: earlierText.replace('test-game-auto', 'test-game-1'),
  })
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await frames(page, 5)
  await send(page, 'pause')
  await send(page, 'save')
  await screenIs(page, 'save')
  expect(await wordsOf(page, 'Save 1')).toBe('Save 1 This save is damaged. An earlier save is kept.')
  await expect(card(page, 'Save 1')).toBeEnabled()
  const earlier = (await stored(page))[`${key('1')}:before`]
  await pressBy(page, 'keys', 'Save 1')
  expect((await asked(page)).title).toBe('Save over Save 1?')
  await send(page, 'ask-yes')
  await expect.poll(() => wordsOf(page, 'Save 1')).toMatch(/^Save 1 Stars \d+ · /)
  await expect(card(page, 'Save 1').locator('img.picture')).toHaveCount(1)
  const after = await stored(page)
  expect(after[`${key('1')}:before`]).toBe(earlier)
  expect(JSON.parse(after[key('1')] ?? '{}').game).toBe('test-game')
})

test('edge case: a page reloaded while the question shows has changed nothing', async ({ page, game }) => {
  await seed(page, damagedAuto)
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'continue')
  await screenIs(page, 'saves')
  const before = await stored(page)
  await send(page, 'slot-auto')
  await expect(question(page)).toBeVisible()
  await page.reload()
  await reopened(page)
  expect(await stored(page)).toEqual(before)
  await send(page, 'skip')
  await send(page, 'continue')
  await screenIs(page, 'saves')
  expect(await wordsOf(page, 'Autosave')).toBe('Autosave This save is damaged. An earlier save is kept.')
})

test('edge case: a pad’s B is "Not now" too', async ({ page, game }) => {
  await padStandIn(page)
  await seed(page, damagedAuto)
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'continue')
  await screenIs(page, 'saves')
  await send(page, 'slot-auto')
  await expect(question(page)).toBeVisible()
  await padPress(page, 1)
  await expect(question(page)).toHaveCount(0)
  expect((await stored(page))[key('auto')]).toBe(damagedText)
})

/** The save before the newest in episode two (the Ultimate Edition's), so playing it reads that episode's file. */
const earlierInTwo = earlierText.replaceAll('"episode":"one"', '"episode":"two"')
const damagedAutoInTwo: Seed = { [key('auto')]: damagedText, [`${key('auto')}:before`]: earlierInTwo }

/** From the menu of the Ultimate Edition to the damaged Autosave's question on "Your saves". */
async function toQuestionInTwo(page: Page, game: string): Promise<void> {
  await seed(page, damagedAutoInTwo)
  await open(page, `${game}?edition=ultimate`)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await frames(page, 30)
  await send(page, 'continue')
  await screenIs(page, 'saves')
  await send(page, 'slot-auto')
  expect((await asked(page)).title).toBe('Autosave is damaged')
}

test('edge case: a slow network: the question comes before the episode is read, then the loading screen, then play', async ({
  page,
  game,
}) => {
  let reads = 0
  await page.route('**/content/level-2.json', async (route) => {
    reads += 1
    await new Promise((done) => setTimeout(done, 2000))
    await route.continue()
  })
  await toQuestionInTwo(page, game)
  expect(reads).toBe(0)
  await expect(page.locator('.automata-loading')).toHaveCount(0)
  await send(page, 'ask-yes')
  await expect(page.locator('.automata-loading .loading')).toBeVisible()
  expect((await stored(page))[key('auto')]).toBe(earlierInTwo)
  await expect(page.locator('.automata-loading')).toHaveCount(0, { timeout: 5000 })
  await screenIs(page, 'play')
  expect(await page.evaluate(() => (window['__automata'].state().game as unknown as { episode: string }).episode)).toBe(
    'two',
  )
})

test('edge case: a failed network: the file is named, and the earlier save stays in its slot', async ({
  page,
  game,
}) => {
  await page.route('**/content/level-2.json', (route) => route.abort())
  await toQuestionInTwo(page, game)
  await send(page, 'ask-yes')
  await expect(page.getByText('content/level-2.json').first()).toBeVisible()
  const now = await stored(page)
  expect(now[key('auto')]).toBe(earlierInTwo)
  expect(now[`${key('auto')}:before`]).toBeNull()
})

test('edge case: a device that refuses storage says it cannot keep saves, and nothing changes', async ({
  page,
  game,
}) => {
  // A stand-in storage that throws on a save once the test says so, as a full device or private browsing does.
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function setItem(name: string, value: string) {
      if ((window as unknown as { refuse?: boolean }).refuse && name.includes(':save:'))
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      set.call(this, name, value)
    }
  })
  await seed(page, damagedAuto)
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'continue')
  await screenIs(page, 'saves')
  const before = await stored(page)
  await page.evaluate(() => Object.assign(window, { refuse: true }))
  await send(page, 'slot-auto')
  await expect(question(page)).toBeVisible()
  await send(page, 'ask-yes')
  await expect(question(page)).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveText(
    "This device can't keep saves right now. Free some space or leave private browsing, then try again.",
  )
  await screenIs(page, 'saves')
  expect(await stored(page)).toEqual(before)
})

test('8: with every save reading, nothing asks and no earlier save is read or put back', async ({ page, game }) => {
  // A spy on the storage: the earlier keys are only ever written (each save keeps the one before it), never read or
  // emptied, when every slot reads.
  await page.addInitScript(() => {
    const touched: string[] = []
    Object.assign(window, { touched })
    const get = Storage.prototype.getItem
    const remove = Storage.prototype.removeItem
    Storage.prototype.getItem = function getItem(name: string) {
      if (name.endsWith(':before')) touched.push(`read ${name}`)
      return get.call(this, name)
    }
    Storage.prototype.removeItem = function removeItem(name: string) {
      if (name.endsWith(':before')) touched.push(`emptied ${name}`)
      remove.call(this, name)
    }
  })
  await seed(page, { [key('auto')]: earlierText, [key('1')]: JSON.stringify(old) })
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'continue')
  await screenIs(page, 'saves')
  await send(page, 'slot-1')
  await screenIs(page, 'play')
  await frames(page, 5)
  await send(page, 'pause')
  await send(page, 'save')
  await send(page, 'save-slot-2')
  await send(page, 'back')
  await send(page, 'load')
  await screenIs(page, 'saves')
  // Play was just saved, so nothing is lost and nothing asks.
  await send(page, 'slot-auto')
  await screenIs(page, 'play')
  await expect(question(page)).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { touched: string[] }).touched)).toEqual([])
})
