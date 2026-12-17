// Step 10a, criteria 12 and 13: a HUD count of pictures (filled for what you have, outlines for the rest, past 5 one
// picture and the number) read aloud as "2 of 3", and text chips that show ticks as time and numbers in the language on.
// The test game's own HUD is left as it is; each case plays a copy with the items it needs.
import { gapBetween } from '../../src/features/touch-places/places.ts'
import type { Page } from '@playwright/test'
import { changeFile, expect, frames, open, ownCopy, screenIs, test } from '../lib/fixture.ts'

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
/** Waits until the game has stepped `n` more ticks. */
const ticks = (page: Page, n: number): Promise<unknown> =>
  page
    .evaluate(() => window['__automata'].state().tick)
    .then((from) => page.waitForFunction(([f, m]) => window['__automata'].state().tick >= f + m, [from, n] as const))
const keep = (page: Page, settings: Record<string, unknown>): Promise<unknown> =>
  page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), settings)

/** A copy of the test game whose HUD shows `items` too, with a round of `seconds`. */
async function withHud(built: string, items: Record<string, unknown>[], seconds = 300) {
  const copy = await ownCopy(built)
  changeFile(copy.dir, 'screens/hud.json', (file) => ({ ...file, items: [...(file['items'] as unknown[]), ...items] }))
  changeFile(copy.dir, 'content/level.json', (file) => ({ ...file, seconds }))
  return copy
}
const at = { where: 'top-right' }
const stars = { ...at, type: 'count', icon: 'star', shows: 'game.score', label: 'stars' }

async function play(page: Page, url: string): Promise<void> {
  await open(page, url)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await frames(page, 4)
}
/** A HUD chip by what it is read aloud as. */
const chip = (page: Page, name: RegExp | string) =>
  page.locator('.automata-shell .hud').getByRole('img', { name, exact: typeof name === 'string' })

/** Sends `event` and waits for the screen of the same name. */
async function goTo(page: Page, event: string): Promise<void> {
  await send(page, event)
  await screenIs(page, event)
}
/** Goes back one screen, to `screen`. */
async function goBack(page: Page, screen: string): Promise<void> {
  await send(page, 'back')
  await screenIs(page, screen)
}

/** A finger held on a point of the picture for `count` ticks: the square walks to it. */
async function walk(page: Page, x: number, y: number, count: number): Promise<void> {
  await page.evaluate(
    ([px, py, n]) => window['__automata'].feedRuns([[n, [{ down: ['pointer'], sticks: { pointer: [px, py] } }]]]),
    [x, y, count] as const,
  )
  await ticks(page, count + 1)
}

test('12: a count of 3 shows outlines, fills one as a star is caught, and is read as "Stars 1 of 3"', async ({
  page,
  served,
}) => {
  const copy = await withHud(served.built, [{ ...stars, of: 3 }])
  try {
    await play(page, copy.url)
    const count = chip(page, 'Stars 0 of 3')
    await expect(count).toBeVisible()
    await expect(count.locator('svg.picture')).toHaveCount(3)
    await expect(count.locator('svg.picture.empty')).toHaveCount(3)
    // The first star is at 300, 160: the square walks there and catches it.
    await walk(page, 300, 160, 120)
    await expect(chip(page, 'Stars 1 of 3')).toBeVisible()
    await expect(chip(page, 'Stars 1 of 3').locator('svg.picture.empty')).toHaveCount(2)
    await expect(chip(page, 'Stars 1 of 3').locator('svg.picture:not(.empty)')).toHaveCount(1)
  } finally {
    await copy.close()
  }
})

test('12: past 5 in all a count shows one picture and the number, its `of` read from the state', async ({
  page,
  served,
}) => {
  // The round's seconds stand in for "how many in all": 300 of them.
  const copy = await withHud(served.built, [{ ...stars, of: 'game.seconds' }])
  try {
    await play(page, copy.url)
    const count = chip(page, /^Stars 0 of \d+$/)
    await expect(count).toBeVisible()
    await expect(count.locator('svg.picture')).toHaveCount(1)
    await expect(count.locator('b')).toHaveText('0')
  } finally {
    await copy.close()
  }
})

for (const [language, number] of [
  ['en', /^1[78],\d{3}$/],
  ['es', /^1[78]\.\d{3}$/],
] as const)
  test(`13: ticks show as time and a number as the language writes it (${language})`, async ({ page, served }) => {
    const copy = await withHud(served.built, [
      { ...at, type: 'text', as: 'time', shows: 'game.ticksLeft', label: 'time' },
      { ...at, type: 'text', as: 'number', shows: 'game.ticksLeft', label: 'stars' },
    ])
    try {
      await keep(page, { language, languagePicked: true })
      await play(page, copy.url)
      const shown = page.locator('.automata-shell .hud .slot.top-right .chip.text b')
      await expect(shown.nth(0)).toHaveText(/^[45]:\d\d$/)
      await expect(shown.nth(1)).toHaveText(number)
      // The test game's own Time chip, with no `as`, shows its whole seconds as it always has.
      await expect(page.locator('.automata-shell .hud .slot.top .chip.text b')).toHaveText(/^\d{3}$/)
    } finally {
      await copy.close()
    }
  })

test('13: a number chip changes with the language at once, picked from the pause menu mid-round', async ({
  page,
  served,
}) => {
  const copy = await withHud(served.built, [
    { ...at, type: 'text', as: 'number', shows: 'game.ticksLeft', label: 'stars' },
  ])
  try {
    await play(page, copy.url)
    const shown = page.locator('.automata-shell .hud .slot.top-right .chip.text b')
    await expect(shown).toHaveText(/^1[78],\d{3}$/)
    // Pause, Settings, Language: one screen each, the round paused under them.
    await goTo(page, 'pause')
    await goTo(page, 'settings')
    await goTo(page, 'language')
    await page.getByRole('radio', { name: 'Español', exact: true }).dispatchEvent('click')
    await page.locator('.automata-shell .modal [role="dialog"] button.primary').dispatchEvent('click')
    await goBack(page, 'settings')
    await goBack(page, 'pause')
    await goBack(page, 'play')
    await expect(shown).toHaveText(/^1[78]\.\d{3}$/)
  } finally {
    await copy.close()
  }
})

for (const textSize of [0, 2])
  test(`10c-hud: Time clears Stars, a right count and Pause at 360 by 640, text ${textSize}`, async ({
    page,
    served,
  }) => {
    const copy = await withHud(served.built, [{ ...stars, of: 3 }])
    try {
      await page.setViewportSize({ width: 360, height: 640 })
      await keep(page, { textSize })
      await play(page, copy.url)
      const chips = await page
        .locator('.hud .chip')
        .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON() as DOMRect))
      expect(chips).toHaveLength(4)
      for (const [index, bounds] of chips.entries())
        for (const other of chips.slice(index + 1)) expect(gapBetween(bounds, other)).toBeGreaterThanOrEqual(8)
    } finally {
      await copy.close()
    }
  })
