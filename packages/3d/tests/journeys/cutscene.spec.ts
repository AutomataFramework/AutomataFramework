// Criterion 8: the gate's cutscene can always be skipped, by the big Skip button, by the skip action on keys and pad,
// and from the pause menu; its captions and its described sound show by default.
import type { Page } from '@playwright/test'
import { expect, modeIs, open, padAxes, padButton, padStandIn, test, ticks, yaw } from '../lib/fixture.ts'

/** Walks east with the stand-in pad's left stick until the gate's cutscene starts. */
async function walkToGate(page: Page): Promise<void> {
  for (let tries = 0; tries < 80; tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one push at a time, looking after each
    if (await page.evaluate(() => (window as unknown as BlockoutWindow)['__automata'].stats().camera === 'cutscene'))
      break
    // oxlint-disable-next-line no-await-in-loop
    const turn = await yaw(page)
    // oxlint-disable-next-line no-await-in-loop
    await padAxes(page, [-Math.sin(turn), -Math.cos(turn), 0, 0])
    // oxlint-disable-next-line no-await-in-loop
    await ticks(page, 15)
  }
  await padAxes(page, [0, 0, 0, 0])
  await modeIs(page, 'cutscene', 2000)
}

/** Every pair of shown controls and caption lines that overlap, by class; none should. */
async function overlaps(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const shown = [
      ...document.querySelectorAll('.automata-shell button, .automata-shell .pad, .automata-shell .lines p'),
    ]
      .map((element) => ({ name: element.className, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && box.height > 0)
    const found: string[] = []
    for (const [i, a] of shown.entries())
      for (const b of shown.slice(i + 1)) {
        const wide = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
        const tall = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
        if (wide > 0 && tall > 0) found.push(`${a.name} over ${b.name} by ${Math.round(wide)} by ${Math.round(tall)}`)
      }
    return found
  })
}

const ended = async (page: Page): Promise<void> => {
  await modeIs(page, 'fixed')
  expect(
    await page.evaluate(() => (window as unknown as BlockoutWindow)['__automata'].state().cutscene ?? null),
  ).toBeNull()
  // Skipped to the end: the objective the cutscene sets at its last line shows.
  await expect(page.locator('.automata-shell .objective')).toHaveText('Find the flag')
}

test('the Skip button is big and on screen, with the caption and the described sound; a tap skips', async ({
  page,
  game,
}) => {
  await padStandIn(page)
  await open(page, game)
  await walkToGate(page)
  const skip = page.locator('.automata-shell button.skip')
  await expect(skip).toBeVisible()
  const box = await skip.boundingBox()
  expect(box?.height).toBeGreaterThanOrEqual(64)
  await expect(page.locator('.automata-shell .caption')).toHaveText('The gate opens.')
  await expect(page.locator('.automata-shell .described')).toHaveText('[A heavy gate scrapes open.]')
  // Skip, Pause, the touch controls and the captions never sit on one another (review I3).
  expect(await overlaps(page)).toEqual([])
  const touch = await page.evaluate(() => 'ontouchstart' in window)
  await (touch ? skip.tap() : skip.click())
  await ended(page)
})

test('the skip action on the keys (Enter) and on the pad (A) skips', async ({ page, game }) => {
  await padStandIn(page)
  await open(page, game)
  await walkToGate(page)
  await page.keyboard.press('Enter')
  await ended(page)
  await page.reload()
  await page.waitForFunction(() => (window as unknown as BlockoutWindow)['__automata']?.ready === true)
  await walkToGate(page)
  await padButton(page, 0, true)
  await ticks(page, 3)
  await padButton(page, 0, false)
  await ended(page)
})

const playing = (page: Page): Promise<boolean> =>
  page.evaluate(() => ((window as unknown as BlockoutWindow)['__automata'].state().cutscene ?? null) !== null)

test('Resume by Enter or by the pad A goes back to the cutscene still playing; a new press then skips', async ({
  page,
  game,
}) => {
  await padStandIn(page)
  await open(page, game)
  await walkToGate(page)
  for (const how of ['Enter', 'pad A']) {
    // oxlint-disable-next-line no-await-in-loop -- one way at a time
    await page.keyboard.press('Escape')
    // oxlint-disable-next-line no-await-in-loop
    await page.waitForFunction(() => (window as unknown as BlockoutWindow)['__automata'].screen?.() === 'pause')
    if (how === 'Enter') {
      // oxlint-disable-next-line no-await-in-loop
      await page.keyboard.down('Enter')
      // oxlint-disable-next-line no-await-in-loop
      await page.waitForTimeout(150)
      // oxlint-disable-next-line no-await-in-loop
      await page.keyboard.up('Enter')
    } else {
      // oxlint-disable-next-line no-await-in-loop
      await padButton(page, 0, true)
      // oxlint-disable-next-line no-await-in-loop
      await page.waitForTimeout(150)
      // oxlint-disable-next-line no-await-in-loop
      await padButton(page, 0, false)
    }
    // oxlint-disable-next-line no-await-in-loop
    await page.waitForFunction(() => (window as unknown as BlockoutWindow)['__automata'].screen?.() === 'play')
    // oxlint-disable-next-line no-await-in-loop
    await ticks(page, 5)
    // oxlint-disable-next-line no-await-in-loop
    expect(await playing(page), `after Resume by ${how}`).toBe(true)
  }
  await page.keyboard.press('Enter')
  await ended(page)
})

test('the pause menu during a cutscene has Skip, which goes back to the game at the end of it', async ({
  page,
  game,
}) => {
  await padStandIn(page)
  await open(page, game)
  await walkToGate(page)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => (window as unknown as BlockoutWindow)['__automata'].screen?.() === 'pause')
  const skip = page.locator('.automata-shell button.skip')
  await expect(skip).toBeVisible()
  expect(await overlaps(page)).toEqual([])
  await expect(page.locator('.automata-shell .caption')).toHaveCount(0)
  await skip.click()
  await ended(page)
})

test('in Spanish, the caption, the described sound and the objective are in Spanish (review I5)', async ({
  page,
  game,
}) => {
  await page.addInitScript(() => localStorage.setItem('automata:blockout:settings', JSON.stringify({ language: 'es' })))
  await padStandIn(page)
  await open(page, game)
  await walkToGate(page)
  await expect(page.locator('.automata-shell .caption')).toHaveText('La puerta se abre.')
  await expect(page.locator('.automata-shell .described')).toHaveText('[Una puerta pesada se abre chirriando.]')
  await expect(page.locator('.automata-shell button.skip')).toHaveText('Saltar')
  await page.keyboard.press('Enter')
  await modeIs(page, 'fixed')
  await expect(page.locator('.automata-shell .objective')).toHaveText('Encuentra la bandera')
})
