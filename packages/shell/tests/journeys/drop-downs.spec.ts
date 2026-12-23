// Step 8, criteria 17 to 20: drop-downs. Accessibility opens as four closed headings and Controls as "Your keys" and
// plain rows; a press opens one and closes any other; closed rows are not on the page; keys and the pad walk the
// headings and the open one's rows; Back always leaves; coming back, the one last opened is open again. Criterion 19 is
// measured in four languages, at Normal and the biggest text, the dyslexia-friendly letters on and off, at this
// profile's size and in the example's 212 px box.
import type { Page } from '@playwright/test'
import {
  backBy,
  expect,
  focusBy,
  frames,
  open,
  openSection,
  padPress,
  padStandIn,
  pressBy,
  screenIs,
  test,
} from '../lib/fixture.ts'
import { builtWithSix, closeSix } from '../lib/six-languages.ts'

test.afterAll(closeSix)

const settled = (page: Page): Promise<unknown> =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const isTouch = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)
const headings = (page: Page) => page.locator('.automata-shell .view [data-fold]')
const heading = (page: Page, name: string) => headings(page).filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) })
const accessHeadings = ['Quick help', 'Seeing', 'Hearing and speech', 'Playing']

/** Keeps these settings before the game reads them, with a stand-in voice that writes down what it says. */
const keep = (page: Page, settings: Record<string, unknown>): Promise<unknown> =>
  page.addInitScript((kept) => {
    localStorage.setItem('automata:test-game:settings', JSON.stringify(kept))
    const said: string[] = []
    Object.assign(window, { said })
    Object.defineProperty(window, 'speechSynthesis', {
      value: { speak: (line: SpeechSynthesisUtterance) => said.push(line.text), cancel: () => {} },
    })
  }, settings)
const lastSaid = (page: Page): Promise<string> =>
  page.evaluate(() => (window as unknown as { said: string[] }).said.at(-1) ?? '')

async function toScreen(page: Page, screen: 'accessibility' | 'controls'): Promise<void> {
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['skip', 'settings', screen]) await send(page, event)
  await screenIs(page, screen)
  await frames(page, 2)
}

test('18: by touch or click, a heading opens its rows and closes any other; Back leaves; the last one opens again', async ({
  page,
  game,
}) => {
  await open(page, game)
  await toScreen(page, 'accessibility')
  // A first visit: four headings, every one closed, and none of their rows on the page.
  await expect(headings(page)).toHaveText(accessHeadings)
  // oxlint-disable-next-line no-await-in-loop -- one heading after another
  for (const name of accessHeadings) await expect(heading(page, name)).toHaveAttribute('data-fold', 'closed')
  await expect(page.getByRole('switch', { name: /^Read menus out loud/ })).toHaveCount(0)
  await expect(page.locator('.automata-shell input[type=range]')).toHaveCount(0)

  await heading(page, 'Seeing').click()
  await expect(heading(page, 'Seeing')).toHaveAttribute('data-fold', 'open')
  await expect(heading(page, 'Seeing')).toHaveAttribute('aria-expanded', 'true')
  await expect(heading(page, 'Seeing').locator('svg.icon')).toHaveCSS('rotate', '180deg')
  await expect(page.getByRole('switch', { name: /^Dyslexia-friendly letters/ })).toBeVisible()
  // Playing opens and Seeing closes: one at a time. Game speed runs 50 to 100 in tens and reads as a share.
  await heading(page, 'Playing').click()
  await expect(heading(page, 'Seeing')).toHaveAttribute('data-fold', 'closed')
  await expect(page.getByRole('switch', { name: /^Dyslexia-friendly letters/ })).toHaveCount(0)
  const speed = page.getByRole('slider', { name: 'Game speed' })
  await expect(speed).toHaveAttribute('min', '50')
  await expect(speed).toHaveAttribute('step', '10')
  await expect(page.locator('.slider').filter({ has: speed }).locator('.out')).toHaveText('100%')
  // Again on the open one closes it; again opens it.
  await heading(page, 'Playing').click()
  await expect(headings(page).locator('xpath=self::*[@data-fold="open"]')).toHaveCount(0)
  await heading(page, 'Playing').click()

  // Back leaves at once with one open, and coming back it is open again.
  await page.getByRole('button', { name: /Back$/ }).click()
  await screenIs(page, 'settings')
  await send(page, 'accessibility')
  await screenIs(page, 'accessibility')
  await expect(heading(page, 'Playing')).toHaveAttribute('data-fold', 'open')
  await expect(speed).toBeVisible()
})

for (const way of ['keys', 'pad'] as const)
  test(`18: by ${way} alone, up and down walk the headings and the open one's rows, a heading is read as open or closed, and Back leaves`, async ({
    page,
    game,
  }) => {
    await keep(page, { narrate: true })
    if (way === 'pad') await padStandIn(page)
    await open(page, game)
    test.skip(await isTouch(page), 'keys and the pad are walked on the computer and the tablet')
    await toScreen(page, 'accessibility')
    // Closed, the next part after Seeing is the next heading: its rows take no focus.
    await focusBy(page, way, 'Seeing')
    await expect.poll(() => lastSaid(page)).toBe('Seeing, closed')
    await (way === 'pad' ? padPress(page, 13) : page.keyboard.press('ArrowDown'))
    await expect(heading(page, 'Hearing and speech')).toBeFocused()
    await (way === 'pad' ? padPress(page, 12) : page.keyboard.press('ArrowUp'))
    await pressBy(page, way, 'Seeing')
    await expect(heading(page, 'Seeing')).toHaveAttribute('data-fold', 'open')
    await expect(heading(page, 'Seeing')).toBeFocused()
    await expect.poll(() => lastSaid(page)).toBe('Seeing, open')
    // Open, down goes into its rows in order, then on to the next heading.
    const order: string[] = []
    for (let step = 0; step < 5; step += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one step at a time, looking after each
      await (way === 'pad' ? padPress(page, 13) : page.keyboard.press('ArrowDown'))
      order.push(
        // oxlint-disable-next-line no-await-in-loop
        await page.evaluate(
          () =>
            document.activeElement?.closest('.item')?.querySelector('.lbl')?.textContent?.replace(/\s+/g, ' ').trim() ??
            '',
        ),
      )
    }
    expect(order[0]).toMatch(/^Bigger text/)
    expect(order.at(-1)).toBe('Hearing and speech')
    // Back leaves with one open; coming back by Back, Seeing is open again and the focus is where it was left.
    await focusBy(page, way, 'Seeing')
    await (way === 'pad' ? padPress(page, 0) : page.keyboard.press('Enter'))
    await expect(heading(page, 'Seeing')).toHaveAttribute('data-fold', 'closed')
    await pressBy(page, way, 'Playing')
    await expect(page.getByRole('slider', { name: 'Game speed' })).toBeVisible()
    await backBy(page, way)
    await screenIs(page, 'settings')
    await pressBy(page, way, 'Accessibility')
    await screenIs(page, 'accessibility')
    await expect(heading(page, 'Playing')).toHaveAttribute('data-fold', 'open')
  })

test('18: a row with the focus whose drop-down closes hands the focus to that heading', async ({ page, game }) => {
  await open(page, game)
  test.skip(await isTouch(page), 'the focus is walked by keys on the computer and the tablet')
  await toScreen(page, 'accessibility')
  await focusBy(page, 'keys', 'Seeing')
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowDown')
  await expect(heading(page, 'Seeing')).toHaveAttribute('data-fold', 'open')
  const bigger = page.getByRole('group', { name: 'Bigger text', exact: true })
  await expect(bigger.getByRole('button', { name: 'Bigger text: More', exact: true })).toBeFocused()
  // Playing opened by a press that takes no focus (as a tap on WebKit does): Seeing closes under the focused row.
  await heading(page, 'Playing').evaluate((part) => (part as HTMLElement).click())
  await expect(heading(page, 'Seeing')).toHaveAttribute('data-fold', 'closed')
  await expect(heading(page, 'Seeing')).toBeFocused()
})

for (const motion of [0, 2])
  test(`18: rows that open fade in with the shell's own move${motion ? ', and at once with Less motion' : ''}`, async ({
    page,
    game,
  }) => {
    await keep(page, { motion })
    await open(page, game)
    await toScreen(page, 'accessibility')
    // The least opacity the first new row shows over the frames after the press.
    const least = await heading(page, 'Seeing').evaluate(async (part) => {
      ;(part as HTMLElement).click()
      let lowest = 1
      for (let frame = 0; frame < 20; frame += 1) {
        // oxlint-disable-next-line no-await-in-loop -- one frame after another
        await new Promise((next) => requestAnimationFrame(next))
        const row = part.nextElementSibling
        if (row) lowest = Math.min(lowest, Number(getComputedStyle(row).opacity))
      }
      return lowest
    })
    if (motion === 0) expect(least).toBeLessThan(0.9)
    else expect(least).toBe(1)
  })

test("18: the browser's Back leaves the screen with a drop-down open", async ({ page, game }) => {
  await open(page, game)
  await toScreen(page, 'accessibility')
  await heading(page, 'Seeing').click()
  await expect(heading(page, 'Seeing')).toHaveAttribute('data-fold', 'open')
  await page.goBack()
  await screenIs(page, 'settings')
})

test('20: Controls folds the key rows into "Your keys" ("Your buttons" after a pad); Tap instead of hold is a row of its own', async ({
  page,
  game,
}) => {
  await padStandIn(page)
  await open(page, game)
  await toScreen(page, 'controls')
  await expect(page.getByRole('switch', { name: /^Tap instead of hold/ })).toBeVisible()
  if (await isTouch(page)) {
    // A phone or tablet with no keys pressed has no key rows: no "Your keys" at all.
    await expect(heading(page, 'Your keys')).toHaveCount(0)
    return
  }
  await expect(heading(page, 'Your keys')).toHaveAttribute('data-fold', 'closed')
  await expect(page.getByRole('button', { name: 'Put the controls back' })).toHaveCount(0)
  await openSection(page, 'Your keys')
  await expect(page.getByRole('button', { name: 'Put the controls back' })).toBeVisible()
  await padPress(page, 13)
  await expect(heading(page, 'Your buttons')).toBeVisible()
})

type Measure = { language: string; textSize: number; readableFont: boolean }
const measures: Measure[] = [
  ...['en', 'es', 'pt', 'ja'].flatMap((language) =>
    [false, true].map((readableFont) => ({ language, textSize: 0, readableFont })),
  ),
  ...['en', 'es'].flatMap((language) => [false, true].map((readableFont) => ({ language, textSize: 2, readableFont }))),
]

const mayWait = ({ language, textSize, readableFont }: Measure): boolean =>
  readableFont && (textSize === 2 ? ['en', 'es'] : ['es', 'pt']).includes(language)

/** What criterion 19 finds wrong on the screen as it stands now. `rowMayWait`: in the 212 px box with the
 * dyslexia-friendly letters (en and es at Bigger 2, es and pt at Normal), the open one's first row may be one scroll
 * or arrow away (the lead, 16:34 UTC). */
const problems = (page: Page, opening: boolean, inShortBox: boolean, rowMayWait = false): Promise<string[]> =>
  page.evaluate(
    ([opened, inBox, rowWaits]) => {
      const found: string[] = []
      const list = document.querySelector<HTMLElement>('.automata-shell .view .items')
      const stage = document.querySelector('.automata-shell')?.getBoundingClientRect()
      if (!list || !stage) return ['no list']
      const box = list.getBoundingClientRect()
      // oxlint-disable-next-line consistent-function-scoping -- it runs in the page, so it must be written inside it
      const name = (part: Element): string => (part.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 30)
      for (const part of list.querySelectorAll('[data-fold]')) {
        const own = part.getBoundingClientRect()
        if (own.bottom <= box.top || own.top >= box.bottom) continue
        if (own.height < 44 - 0.5) found.push(`"${name(part)}" is ${own.height} px tall`)
        const label = part.querySelector('.lbl')
        // Its lines: the tops of its words' boxes (a line height may be "normal", so it is not measured).
        const words = document.createRange()
        if (label) words.selectNodeContents(label)
        const lines = new Set([...words.getClientRects()].map((r) => Math.round(r.top)))
        // More than one line only where one line cannot hold it, the room being the heading's less its arrow; the
        // break is at a space, since a word wider than its label shows as cut below.
        const style = getComputedStyle(part)
        const arrow = part.querySelector('svg.icon')?.getBoundingClientRect().width ?? 0
        const room =
          part.clientWidth -
          Number.parseFloat(style.paddingLeft) -
          Number.parseFloat(style.paddingRight) -
          Number.parseFloat(style.columnGap) -
          arrow
        // Its width on one line: the same words, unwrapped, measured beside it.
        const whole = label?.cloneNode(true) as HTMLElement | undefined
        if (whole) Object.assign(whole.style, { position: 'absolute', whiteSpace: 'nowrap', width: 'auto' })
        if (whole) label?.after(whole)
        const needs = whole?.getBoundingClientRect().width ?? 0
        whole?.remove()
        if (lines.size > 1 && needs <= room + 1)
          found.push(`"${name(part)}" takes more than one line, though one line holds it`)
      }
      // No two parts meet; no word in the list is cut at its edge.
      const parts = [...list.children].filter((part) => part.getClientRects().length > 0)
      for (let at = 1; at < parts.length; at += 1) {
        const a = parts[at - 1]?.getBoundingClientRect()
        const b = parts[at]?.getBoundingClientRect()
        if (a && b && b.top < a.bottom - 1) found.push(`"${name(parts[at - 1] as Element)}" overlaps the next row`)
      }
      for (const label of list.querySelectorAll('.lbl'))
        if (label.scrollWidth > label.clientWidth + 1) found.push(`"${name(label)}" is cut`)
      const back = document.querySelector('.automata-shell .view .back')?.getBoundingClientRect()
      if (!back || back.bottom > stage.bottom + 1) found.push('Back cannot be reached')
      if (!opened) {
        // Closed: the list holds what it shows, no more and no less, so it neither scrolls nor leaves a gap. In the 212 px
        // box four headings of 44 px cannot fit under the title (about 106 px of list), so there it scrolls as the
        // approved mockup draws it; the gap is still measured. Named in the report to the Gauntlet lead.
        if (!inBox && list.scrollHeight > list.clientHeight + 1) found.push('the closed list scrolls')
        const last = parts.at(-1)?.getBoundingClientRect()
        const pad = Number.parseFloat(getComputedStyle(list).paddingBottom)
        if (last && box.bottom - pad - last.bottom > 2) found.push(`${Math.round(box.bottom - last.bottom)} px blank`)
      } else {
        // Open: its heading and at least one whole row of it show inside the list.
        const head = list.querySelector('[data-fold="open"]')
        const row = head?.nextElementSibling?.getBoundingClientRect()
        const own = head?.getBoundingClientRect()
        if (!own || own.top < box.top - 1 || own.bottom > box.bottom + 1) found.push('the open heading is not whole')
        if (inBox && rowWaits) {
          if (!row || row.top >= box.bottom - 1) found.push("the open one's first row is not one scroll away")
        } else if (!row || row.bottom > box.bottom + 1) found.push('no whole row of the open one shows')
      }
      return found
    },
    [opening, inShortBox, rowMayWait] as const,
  )

for (const size of ["this profile's size", "the example's 212 px box"])
  test(`19: on ${size}, a card is as tall as its rows, each heading on one line or, where it cannot fit, broken at a space, in every language measured`, async ({
    page,
  }) => {
    test.setTimeout(240_000)
    const six = await builtWithSix()
    if (size !== "this profile's size") await page.setViewportSize({ width: 640, height: 212 })
    const seen: Record<string, string[]> = {}
    for (const measure of measures) {
      // oxlint-disable no-await-in-loop -- one language and size of text after another, on a fresh page each
      await page.addInitScript((kept) => {
        localStorage.setItem('automata:test-game:settings', JSON.stringify(kept))
      }, measure)
      await open(page, six.url)
      for (const screen of ['accessibility', 'controls'] as const) {
        await toScreen(page, screen)
        await settled(page)
        const key = `${measure.language} text ${measure.textSize} letters ${measure.readableFont} ${screen}`
        seen[`${key} closed`] = await problems(page, false, size !== "this profile's size")
        for (const name of await headings(page).evaluateAll((all) => all.map((e) => e.getAttribute('data-section')))) {
          await page.locator(`.automata-shell [data-section="${name}"]`).click()
          await settled(page)
          seen[`${key} ${name} open`] = await problems(page, true, size !== "this profile's size", mayWait(measure))
        }
        await send(page, 'back')
        await send(page, 'back')
      }
      // oxlint-enable no-await-in-loop
    }
    expect(Object.fromEntries(Object.entries(seen).filter(([, found]) => found.length > 0))).toEqual({})
  })
