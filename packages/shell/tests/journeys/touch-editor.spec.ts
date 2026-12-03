// Step 4, criteria 12 to 15: the on-screen buttons fade when left alone and come back at a touch; a slider sets how
// much they show; the layout editor shows a grid, snaps to it, keeps nothing until Save, and offers tap per button.
import type { Page } from '@playwright/test'
import { changeFile, expect, keptSettings, open, ownCopy, screenIs, test } from '../lib/fixture.ts'

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const isTouch = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)
const strength = (page: Page): Promise<number> =>
  page.locator('.automata-shell .touch').evaluate((box) => Number(getComputedStyle(box).opacity))

/** Waits until `ms` have passed since `from` (a `Date.now()`), in real time. */
async function until(page: Page, from: number, ms: number): Promise<void> {
  // oxlint-disable-next-line no-await-in-loop -- real time must pass
  while (Date.now() - from < ms) await page.waitForTimeout(Math.max(1, ms - (Date.now() - from)))
}

test('12, 13: in play the buttons fade to 30% two seconds after a touch and come back at the next, at their own strength', async ({
  page,
  served,
}) => {
  const copy = await ownCopy(served.built)
  changeFile(copy.dir, 'screens/controls-screen.json', (file) => ({
    ...file,
    items: [
      ...(file.items as unknown[]),
      { type: 'slider', id: 'touch-opacity', label: 'touchOpacity', setting: 'touchOpacity' },
    ],
  }))
  try {
    await open(page, copy.url)
    test.skip(!(await isTouch(page)), 'the on-screen buttons show on a touch screen')
    await send(page, 'skip')
    await send(page, 'new-game')
    await screenIs(page, 'play')
    await page.locator('canvas').tap()
    const touched = Date.now()
    await until(page, touched, 500)
    expect(await strength(page)).toBeCloseTo(1, 1)
    await test.info().attach('buttons-0.5s', { body: await page.screenshot(), contentType: 'image/png' })
    await until(page, touched, 3500)
    expect(await strength(page)).toBeCloseTo(0.3, 1)
    await test.info().attach('buttons-3.5s', { body: await page.screenshot(), contentType: 'image/png' })
    await page.locator('canvas').tap()
    await expect.poll(() => strength(page)).toBeCloseTo(1, 1)

    // The slider: half strength, kept after a reload.
    // oxlint-disable-next-line no-await-in-loop -- one screen after another
    for (const event of ['pause', 'settings', 'controls']) await send(page, event)
    const slider = page.getByRole('slider', { name: 'How much the buttons show' })
    await slider.fill('50')
    expect((await keptSettings(page)).touchOpacity).toBe(50)
    // oxlint-disable-next-line no-await-in-loop -- one screen after another
    for (const event of ['back', 'back', 'resume']) await send(page, event)
    await page.locator('canvas').tap()
    await expect.poll(() => strength(page)).toBeCloseTo(0.5, 1)
  } finally {
    await copy.close()
  }
})

test('14, 15: the editor snaps to a grid, Cancel keeps nothing, Save keeps the layout and the tap of one button', async ({
  page,
  game,
}) => {
  await open(page, game)
  await page.evaluate(() => {
    const a = window['__automata']
    for (const e of ['skip', 'settings', 'controls', 'move-controls']) a.send(e)
  })
  await screenIs(page, 'move-controls')
  await expect(page.locator('.automata-shell .touch.editing .grid')).toBeVisible()
  const stick = page.locator('button.pad.stick')
  const drag = async (toX: number, toY: number): Promise<void> => {
    const box = await stick.boundingBox()
    await page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2)
    await page.mouse.down()
    await page.mouse.move(toX, toY, { steps: 5 })
    await page.mouse.up()
  }
  const stage = page.viewportSize() ?? { width: 0, height: 0 }
  await drag(stage.width * 0.51, stage.height * 0.49)
  // Nothing is kept until Save.
  expect((await keptSettings(page)).touch ?? []).toEqual([])
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await screenIs(page, 'controls')
  expect((await keptSettings(page)).touch ?? []).toEqual([])

  await send(page, 'move-controls')
  await screenIs(page, 'move-controls')
  await drag(stage.width * 0.51, stage.height * 0.49)
  // Jump picked: its own "Tap instead of hold".
  await page.locator('button.pad.button').click()
  await page.getByRole('switch', { name: 'Tap instead of hold' }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await screenIs(page, 'controls')
  const kept = await keptSettings(page)
  const [place] = kept.touch as { x: number; y: number }[]
  // On the grid: every 4% of the picture.
  expect(Math.abs((place?.x ?? 0) / 0.04 - Math.round((place?.x ?? 0) / 0.04))).toBeLessThan(1e-6)
  expect(Math.abs((place?.y ?? 0) / 0.04 - Math.round((place?.y ?? 0) / 0.04))).toBeLessThan(1e-6)
  expect(place?.x).toBeCloseTo(0.52, 2)
  expect((kept.bindings as { tap: string[] }[])[0]?.tap).toEqual(['jump'])

  // "Put them back" puts the draft back, unsaved; Escape is Cancel.
  await send(page, 'move-controls')
  await page.getByRole('button', { name: 'Put them back' }).click()
  expect((await keptSettings(page)).touch).toEqual(kept.touch)
  if (!(await isTouch(page))) {
    await page.keyboard.press('Escape')
    await screenIs(page, 'controls')
    expect((await keptSettings(page)).touch).toEqual(kept.touch)
  }
})
