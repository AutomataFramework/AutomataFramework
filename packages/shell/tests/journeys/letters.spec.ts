// Step 4, criterion 22: a switch puts every word of the shell in letters made for dyslexia (OpenDyslexic, which the
// test game brings); Help seeing turns it on and says so. The font is asked for only once the switch is on; at every
// text size, in English and Spanish, no button's words are cut off and no two parts overlap. A game without the font has
// no switch at all.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import {
  expect,
  framed,
  keptSettings,
  open,
  openSection,
  ownCopy,
  pressBy,
  reopened,
  screenIs,
  test,
} from '../lib/fixture.ts'

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const way = async (page: Page): Promise<'touch' | 'keys'> =>
  (await page.evaluate(() => 'ontouchstart' in window)) ? 'touch' : 'keys'
const letters = (page: Page) => page.getByRole('switch', { name: /^Dyslexia-friendly letters/ })

async function toAccessibility(page: Page): Promise<void> {
  // oxlint-disable-next-line no-await-in-loop -- one screen after the other
  for (const event of ['skip', 'settings', 'accessibility']) await send(page, event)
  await screenIs(page, 'accessibility')
}

/** The first family each kind of part is drawn in: a title, a button, the HUD's words. */
const familyOf = (page: Page, selector: string): Promise<string> =>
  page
    .locator(selector)
    .first()
    .evaluate((part) => getComputedStyle(part).fontFamily.split(',')[0]?.trim() ?? '')

test('22: the switch puts the words in OpenDyslexic, asked for only once it is on, and it is kept', async ({
  page,
  game,
}) => {
  const asked: string[] = []
  page.on('request', (request) => {
    if (/opendyslexic/i.test(request.url())) asked.push(request.url())
  })
  await open(page, game)
  await toAccessibility(page)
  expect(asked).toEqual([])
  await openSection(page, 'Seeing', await way(page))
  await expect(letters(page)).toHaveAttribute('aria-checked', 'false')
  expect(await familyOf(page, '.automata-shell .view button')).not.toMatch(/OpenDyslexic/)

  await pressBy(page, await way(page), 'Dyslexia-friendly letters')
  await expect(letters(page)).toHaveAttribute('aria-checked', 'true')
  await expect.poll(() => asked.length).toBeGreaterThan(0)
  expect(await familyOf(page, '.automata-shell .view button')).toMatch(/OpenDyslexic/)
  expect(await familyOf(page, '.automata-shell .view h1')).toMatch(/OpenDyslexic/)
  await page.evaluate(() => document.fonts.ready)
  await test.info().attach('accessibility-letters-on', { body: await page.screenshot(), contentType: 'image/png' })

  await page.reload()
  await reopened(page)
  expect((await keptSettings(page))['readableFont']).toBe(true)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  expect(await familyOf(page, '.hud .chip')).toMatch(/OpenDyslexic/)
})

test('22: Help seeing turns the letters on, and its line says so', async ({ page, game }) => {
  await open(page, game)
  await toAccessibility(page)
  await openSection(page, 'Quick help', await way(page))
  const seeing = page.getByRole('switch', { name: /^Help seeing/ })
  await expect(seeing).toContainText('letters that are easier to read')
  await pressBy(page, await way(page), 'Help seeing')
  await expect(seeing).toHaveAttribute('aria-checked', 'true')
  await openSection(page, 'Seeing', await way(page))
  await expect(letters(page)).toHaveAttribute('aria-checked', 'true')
  expect((await keptSettings(page))['readableFont']).toBe(true)
})

type Box = { x: number; y: number; width: number; height: number; name: string }

/** What is wrong with the screen showing: a button whose words poke out of it, and two parts that overlap. */
const layoutProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const problems: string[] = []
    // oxlint-disable-next-line consistent-function-scoping -- it runs in the page, so it must be written inside it
    const box = (part: Element): Box => {
      const { x, y, width, height } = part.getBoundingClientRect()
      return { x, y, width, height, name: (part.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) }
    }
    for (const button of document.querySelectorAll('.automata-shell .view button')) {
      const outer = box(button)
      const cut = [...button.querySelectorAll('span, small')].some((part) => {
        const inner = box(part)
        return inner.width > 0 && (inner.x < outer.x - 1 || inner.x + inner.width > outer.x + outer.width + 1)
      })
      if (cut || button.scrollWidth > button.clientWidth + 1) problems.push(`cut off: "${outer.name}"`)
    }
    // A list part scrolled out of its list's box is not seen: only the part inside the box can overlap anything.
    const seen = (part: Element): Box => {
      const own = box(part)
      const list = part.closest('.items')
      if (!list || part === list) return own
      const clip = list.getBoundingClientRect()
      const top = Math.max(own.y, clip.y)
      const bottom = Math.min(own.y + own.height, clip.y + clip.height)
      return { ...own, y: top, height: Math.max(0, bottom - top) }
    }
    const parts = [
      ...document.querySelectorAll('.automata-shell .view header, .automata-shell .view .items > *, .view .back'),
    ]
      .map(seen)
      .filter((part) => part.height > 0 && part.width > 0)
    // oxlint-disable-next-line consistent-function-scoping -- it runs in the page, so it must be written inside it
    const overlap = (a: Box, b: Box): boolean =>
      a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1
    for (const [i, a] of parts.entries())
      for (const b of parts.slice(i + 1)) if (overlap(a, b)) problems.push(`overlap: "${a.name}" and "${b.name}"`)
    return problems
  })

test('22: at each text size, in English and Spanish, no button is cut off and no parts overlap', async ({
  page,
  game,
}) => {
  test.setTimeout(120_000)
  await open(page, game)
  const found: string[] = []
  for (const language of ['en', 'es'])
    for (const textSize of [0, 1, 2]) {
      // oxlint-disable-next-line no-await-in-loop -- one setting at a time, each measured after a reload
      await page.evaluate(
        ([lang, size]) => {
          const key = 'automata:test-game:settings'
          const kept = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>
          localStorage.setItem(key, JSON.stringify({ ...kept, language: lang, textSize: size, readableFont: true }))
        },
        [language, textSize] as const,
      )
      // oxlint-disable-next-line no-await-in-loop
      await page.reload()
      // oxlint-disable-next-line no-await-in-loop
      await reopened(page)
      for (const [event, screen] of [
        ['skip', 'menu'],
        ['settings', 'settings'],
        ['accessibility', 'accessibility'],
        ['colours', 'colours'],
      ] as const) {
        // oxlint-disable-next-line no-await-in-loop
        await send(page, event)
        // oxlint-disable-next-line no-await-in-loop
        await screenIs(page, screen)
        // oxlint-disable-next-line no-await-in-loop
        await page.evaluate(() => document.fonts.ready)
        // oxlint-disable-next-line no-await-in-loop
        await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
        // oxlint-disable-next-line no-await-in-loop
        for (const problem of await layoutProblems(page))
          found.push(`${language} text ${textSize} ${screen}: ${problem}`)
        // Step 8: Accessibility folds its rows, so each drop-down is opened and measured with its rows showing.
        if (screen === 'accessibility')
          // oxlint-disable-next-line no-await-in-loop
          for (const section of await page.locator('.automata-shell [data-section]').all()) {
            // oxlint-disable-next-line no-await-in-loop
            await section.click()
            // oxlint-disable-next-line no-await-in-loop
            await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
            // oxlint-disable-next-line no-await-in-loop
            const name = await section.getAttribute('data-section')
            // oxlint-disable-next-line no-await-in-loop
            for (const problem of await layoutProblems(page))
              found.push(`${language} text ${textSize} ${screen} ${name}: ${problem}`)
          }
      }
      // oxlint-disable-next-line no-await-in-loop
      const shot = await page.screenshot()
      // oxlint-disable-next-line no-await-in-loop
      await test.info().attach(`colours-${language}-text-${textSize}`, { body: shot, contentType: 'image/png' })
    }
  expect(found).toEqual([])
})

test('22: a game without the font has no letters switch, and Help seeing says what it always said', async ({
  page,
  served,
}) => {
  const copy = await ownCopy(served.built)
  // The same game with the font's faces taken out of its styles, as a game that never brought the font.
  const assets = join(copy.dir, 'assets')
  for (const file of readdirSync(assets).filter((name) => name.endsWith('.css'))) {
    const path = join(assets, file)
    writeFileSync(path, readFileSync(path, 'utf8').replace(/@font-face\{[^}]*OpenDyslexic[^}]*\}/gi, ''))
  }
  await open(page, copy.url)
  await toAccessibility(page)
  // Seeing is open, so a letters switch would be on the page if it were there.
  await openSection(page, 'Seeing', await way(page))
  await expect(letters(page)).toHaveCount(0)
  await openSection(page, 'Quick help', await way(page))
  await expect(page.getByRole('switch', { name: /^Help seeing/ }).locator('small')).toHaveText(
    'Bigger words, stronger colours, menus read out loud',
  )
  await pressBy(page, await way(page), 'Help seeing')
  expect((await keptSettings(page))['readableFont']).not.toBe(true)
  await copy.close()
})

// Step 7, criterion 13, N1 (4-n): the controls strip under a framed game follows the letters too, and without them it
// is in the shell's one font, Noto Sans, first.
test('22: the controls strip is in OpenDyslexic with the letters on, and in Noto Sans without', async ({
  page,
  served,
}) => {
  const copy = await framed(served.built, { controlsBanner: true }, { start: 'own' })
  const strip = '.automata-controls-banner'
  try {
    await open(page, copy.url)
    expect(await familyOf(page, strip)).toMatch(/Noto Sans/)
    await toAccessibility(page)
    await openSection(page, 'Seeing', await way(page))
    await pressBy(page, await way(page), 'Dyslexia-friendly letters')
    await expect(letters(page)).toHaveAttribute('aria-checked', 'true')
    await expect.poll(() => familyOf(page, strip)).toMatch(/OpenDyslexic/)
  } finally {
    await copy.close()
  }
})

// Step 7, criterion 13, N3 (4-n), mockup board 8: with the letters on, each colour's name keeps to one line where its
// row is wide enough for it; where it is not, it is whole: every piece of its text shows, broken only at a space. The
// small phone upright (360) is too narrow for any name but Normal; at 460 every name fits. Both ways must run.
type Measure = { text: string; fits: boolean; lines: number; cut: boolean; midWord: boolean; box: string }
// Measured once nothing is sliding in: a screen rising from the bottom is not cut by the window, only late.
const measureNames = async (page: Page): Promise<Measure[]> =>
  (await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running')), page)
    .locator('.automata-shell [role=radio] .lbl')
    .evaluateAll((labels) =>
      labels.map((label) => {
        const row = label.parentElement as HTMLElement
        // A row a long list has scrolled away is not cut: it is brought clear of the fade as an arrow press would, but
        // only by boxes a player can scroll (auto or scroll); a box that hides or clips stays where it is and cuts.
        for (let around = row.parentElement; around && around !== document.body; around = around.parentElement) {
          const its = getComputedStyle(around)
          if (its.overflowY !== 'auto' && its.overflowY !== 'scroll') continue
          const [edge, at] = [around.getBoundingClientRect(), row.getBoundingClientRect()]
          const top = edge.top + around.clientTop + Number.parseFloat(its.scrollPaddingTop || '0')
          const bottom =
            edge.top + around.clientTop + around.clientHeight - Number.parseFloat(its.scrollPaddingBottom || '0')
          if (at.bottom > bottom) around.scrollTop += at.bottom - bottom
          else if (at.top < top) around.scrollTop -= top - at.top
        }
        const rowLook = getComputedStyle(row)
        const rowBox = row.getBoundingClientRect()
        // The room the name may show in: the row inside its side padding, less the tick's place (held ticked or not),
        // cut down by every box from the label up that hides what overflows it.
        const tick = (row.querySelector('.tick') as HTMLElement).getBoundingClientRect().width
        const room =
          row.clientWidth -
          Number.parseFloat(rowLook.paddingLeft) -
          Number.parseFloat(rowLook.paddingRight) -
          (tick > 0 ? tick + Number.parseFloat(rowLook.columnGap) : 0)
        const left = rowBox.left + row.clientLeft + Number.parseFloat(rowLook.paddingLeft)
        const seen = {
          left,
          right: left + room,
          top: rowBox.top + row.clientTop,
          bottom: rowBox.top + row.clientTop + row.clientHeight,
        }
        let clipped = false
        const fades: Element[] = []
        // Up to the page's body, whose own clip is the window's and never holds the shell's boxes.
        for (let around: Element | null = label; around && around !== document.body; around = around.parentElement) {
          const its = getComputedStyle(around)
          clipped ||= its.clipPath !== 'none' || its.visibility === 'hidden'
          // A mask leaves part unpainted. The one allowed is the list's own fade, on its first and last 2.2em only.
          if (its.maskImage !== 'none' || its.webkitMaskImage !== 'none') {
            if (around.classList.contains('items')) fades.push(around)
            else clipped = true
          }
          if (its.overflowX === 'visible' && its.overflowY === 'visible') continue
          const edge = around.getBoundingClientRect()
          seen.left = Math.max(seen.left, edge.left + around.clientLeft)
          seen.right = Math.min(seen.right, edge.left + around.clientLeft + around.clientWidth)
          seen.top = Math.max(seen.top, edge.top + around.clientTop)
          seen.bottom = Math.min(seen.bottom, edge.top + around.clientTop + around.clientHeight)
        }
        // The name's own text, piece by piece as it is laid out: each piece must lie inside what shows.
        const text = [...label.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())
        const words = text?.textContent ?? ''
        const range = document.createRange()
        range.selectNodeContents(text as Node)
        const pieces = [...range.getClientRects()].filter((piece) => piece.width > 0)
        const hidden = pieces.some(
          (piece) =>
            piece.left < seen.left - 0.5 ||
            piece.right > seen.right + 0.5 ||
            piece.top < seen.top - 0.5 ||
            piece.bottom > seen.bottom + 0.5,
        )
        const inFade = fades.some((list) => {
          // The fade is on the side where more of the list is hidden: below while more is below, above once scrolled.
          const [edge, band] = [list.getBoundingClientRect(), 2.2 * Number.parseFloat(getComputedStyle(list).fontSize)]
          const [above, below] = [list.scrollTop > 0, list.scrollTop + list.clientHeight < list.scrollHeight - 1]
          return pieces.some(
            (piece) =>
              (above && piece.top < edge.top + band - 0.5) || (below && piece.bottom > edge.bottom - band + 0.5),
          )
        })
        const lines = new Set(pieces.map((piece) => Math.round(piece.top))).size
        const top = (at: number): number => (
          range.setStart(text as Node, at),
          range.setEnd(text as Node, at + 1),
          range.getBoundingClientRect().top
        )
        // A line that starts at a letter whose letter before is not a space was broken inside a word.
        const midWord = [...words].some(
          (letter, at) => at > 0 && top(at) > top(at - 1) + 1 && words[at - 1] !== ' ' && letter !== ' ',
        )
        const box = label.getBoundingClientRect()
        const [wrapWas, flexWas] = [label.style.whiteSpace, label.style.flex]
        label.style.whiteSpace = 'nowrap'
        label.style.flex = 'none'
        const whole = label.scrollWidth
        label.style.whiteSpace = wrapWas
        label.style.flex = flexWas
        return {
          text: label.textContent ?? '',
          fits: whole <= room + 0.5,
          lines,
          cut: clipped || hidden || inFade || pieces.length === 0,
          midWord,
          box: `${Math.round(box.width)}x${Math.round(box.height)}`,
        }
      }),
    )
for (const language of ['en', 'es'])
  test(`22: with the letters on, each colour name is on one line where it fits and whole where not, in ${language}`, async ({
    page,
    game,
  }, info) => {
    test.skip(info.project.name !== 'small-phone', 'the small phone is where the names wrapped')
    await page.addInitScript(
      (code) =>
        localStorage.setItem(
          'automata:test-game:settings',
          JSON.stringify({ language: code, languagePicked: true, readableFont: true }),
        ),
      language,
    )
    await open(page, game)
    // oxlint-disable-next-line no-await-in-loop -- one screen after the other
    for (const event of ['skip', 'settings', 'accessibility', 'colours']) await send(page, event)
    await screenIs(page, 'colours')
    await page.evaluate(() => document.fonts.ready)
    // Each way runs at its own size: names too wide for the row at 360, names that fit at 460.
    const ran: Record<string, number> = {}
    for (const width of [360, 460]) {
      // oxlint-disable-next-line no-await-in-loop -- one size after the other
      await page.setViewportSize({ width, height: 640 })
      // oxlint-disable-next-line no-await-in-loop -- one size after the other
      const names = await measureNames(page)
      expect(names.length).toBeGreaterThan(3)
      for (const name of names) {
        const branch = `${name.fits ? 'fits' : 'wraps'} at ${width}`
        ran[branch] = (ran[branch] ?? 0) + 1
        const want = name.fits ? { lines: 1 } : {}
        expect(name, `${name.text} at ${width}`).toEqual({ ...name, ...want, cut: false, midWord: false })
      }
    }
    expect(ran['wraps at 360'], 'a name too wide for its row, at 360').toBeGreaterThan(0)
    expect(ran['fits at 460'], 'a name that fits its row, at 460').toBeGreaterThan(3)
    // Picking a colour moves no name: each label's box is the same ticked or not.
    await page.setViewportSize({ width: 360, height: 640 })
    const before = (await measureNames(page)).map((name) => name.box)
    await page.locator('.automata-shell [role=radio]').nth(1).click()
    await expect(page.locator('.automata-shell [role=radio]').nth(1)).toHaveAttribute('aria-checked', 'true')
    expect((await measureNames(page)).map((name) => name.box)).toEqual(before)
  })
