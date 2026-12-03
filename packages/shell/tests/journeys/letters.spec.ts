// Step 4, criterion 22: a switch puts every word of the shell in letters made for dyslexia (OpenDyslexic, which the
// test game brings); Help seeing turns it on and says so. The font is asked for only once the switch is on; at every
// text size, in English and Spanish, no button's words are cut off and no two parts overlap. A game without the font has
// no switch at all.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, keptSettings, open, ownCopy, pressBy, reopened, screenIs, test } from '../lib/fixture.ts'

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
  const seeing = page.getByRole('switch', { name: /^Help seeing/ })
  await expect(seeing).toContainText('letters that are easier to read')
  await pressBy(page, await way(page), 'Help seeing')
  await expect(seeing).toHaveAttribute('aria-checked', 'true')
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
  await expect(page.getByRole('switch', { name: /^Help seeing/ }).locator('small')).toHaveText(
    'Bigger words, stronger colours, menus read out loud',
  )
  await expect(letters(page)).toHaveCount(0)
  await pressBy(page, await way(page), 'Help seeing')
  expect((await keptSettings(page))['readableFont']).not.toBe(true)
  await copy.close()
})
