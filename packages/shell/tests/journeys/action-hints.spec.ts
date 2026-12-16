// Step 10a, criteria 9 to 11: a thing you can use. The test game's chest (and, by its test switch, a sign and a box
// right by it) asks for a hint on every tick the square is in reach; the shell draws a marker over the thing and the
// thing's actions as buttons by the right thumb. Built and shot on the small phone first (touch is first class).
import type { Page } from '@playwright/test'
import { changeFile, expect, frames, open, ownCopy, screenIs, test } from '../lib/fixture.ts'

/** The test game's `use` and `next`: no standing touch button, since on touch the bar is their button. */
const useAndNext = [
  { id: 'use', label: 'use', kind: 'button', keys: ['KeyE'], pad: ['button:2'], touch: false },
  { id: 'next', label: 'next', kind: 'button', keys: ['Tab'], pad: ['button:5'], touch: false },
]

/** A copy of the test game with `use` and `next` in its controls file. */
async function withUse(built: string) {
  const copy = await ownCopy(built)
  changeFile(copy.dir, 'config/controls.json', (file) => ({
    ...file,
    actions: [...(file['actions'] as unknown[]), ...useAndNext],
  }))
  return copy
}

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)

/** A finger held on a point of the picture, for `ticks`: the square walks to it. */
const walk = (page: Page, x: number, y: number, ticks: number): Promise<void> =>
  page.evaluate(
    ([px, py, n]) => window['__automata'].feedRuns([[n, [{ down: ['pointer'], sticks: { pointer: [px, py] } }]]]),
    [x, y, ticks] as const,
  )

/** What the test game's things have had done to them, in order ("chest:look"). */
const used = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window['__automata'].state().game as unknown as { used?: string[] }).used ?? [])

async function play(page: Page, url: string, query: string): Promise<void> {
  await open(page, url, query)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await frames(page, 4)
}

test('10a criterion 9: standing by the chest, its marker and its button show; a tap does it; walking away removes both', async ({
  page,
  served,
}) => {
  const copy = await withUse(served.built)
  try {
    await play(page, copy.url, '?things=1')
    const marker = page.locator('.automata-shell .action-hints .marker')
    const look = page.locator('.automata-shell .action-hints').getByRole('button', { name: 'Look', exact: true })
    await expect(marker).toHaveCount(0)
    // The chest stands at 200, 178; the square walks there.
    await walk(page, 200, 178, 60)
    await expect(marker).toHaveCount(1)
    await expect(look).toBeVisible()
    if (test.info().project.name === 'small-phone') await look.tap()
    else await look.click()
    await expect.poll(() => used(page)).toEqual(['chest:look'])
    await walk(page, 40, 60, 90)
    await expect(marker).toHaveCount(0)
    await expect(look).toHaveCount(0)
  } finally {
    await copy.close()
  }
})
