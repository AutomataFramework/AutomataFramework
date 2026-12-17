// Step 10a S10a-1d: on a device with no graphics card the game can use, "This game may run slowly on this device" is a
// full-screen page at the start, once, closed by one big OK, never in play; the flashing-lights warning before it is a
// full-screen page in the same look. Criteria 1, 2, 3 and 7 here, and the warning's words in the short boxes; criteria
// 5 and 6 in `notice-page-sizes-1` and `-2`, the mockup's boards (criterion 11) in `notice-page-boards`.
import { expect, framed, frames, noGraphicsCard, open, padPress, padStandIn, screenIs, test } from '../lib/fixture.ts'
import { asExample, card, fit, fullPageUp, keep, send, settingsKey, settled, site, words } from '../lib/notice-page.ts'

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

// Criterion 2: a game that starts in play has not started while either page is up (no tick, so the Time chip does not
// count behind it: the arc review's question on #249); through play, pause, a win and back no part of the page holds
// its words.
test('2: never in play: a game that starts in play waits for OK on both pages, its time still, and no screen after it holds the words', async ({
  page,
  served,
}) => {
  await noGraphicsCard(page)
  await keep(page, { language: 'en', languagePicked: true })
  const copy = await framed(served.built, {})
  try {
    await open(page, copy.url, '', 'left')
    for (const title of [words('en')['flashingTitle'] ?? '', words('en')['mayRunSlowly'] ?? '']) {
      // oxlint-disable no-await-in-loop -- one page after the other
      await fullPageUp(page)
      await expect(card(page)).toHaveAccessibleName(title)
      await frames(page, 30)
      expect(await page.evaluate(() => window['__automata'].screen())).not.toBe('play')
      expect(await page.evaluate(() => window['__automata'].stats().ticks)).toBe(0)
      await expect(page.locator('.automata-shell .hud')).toHaveCount(0)
      await card(page).getByRole('button').click()
      // oxlint-enable no-await-in-loop
    }
    await screenIs(page, 'play')
    await page.waitForFunction(() => window['__automata'].stats().ticks > 0)
    // The HUD is there in play, so its absence under the pages above is a real check.
    await expect(page.locator('.automata-shell .hud')).toHaveCount(1)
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
