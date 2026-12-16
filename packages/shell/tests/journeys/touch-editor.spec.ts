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
  // A round longer than the case: on a slow runner (CI at c9f282e) the test game's six-second round ran out during
  // the case's waits, and the lose screen's backdrop took the last tap.
  changeFile(copy.dir, 'content/level.json', (level) => ({ ...level, seconds: 120 }))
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
    // Back in play once the pause screen's dimmed backdrop has gone, so the tap reaches the picture.
    await screenIs(page, 'play')
    await expect(page.locator('.automata-shell .scrim')).toHaveCount(0)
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
  const safe = (await page.locator('.automata-shell .touch').boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }
  // Jump picked: its own "Tap instead of hold".
  await page.locator('button.pad.button').click()
  await page.getByRole('switch', { name: 'Tap instead of hold' }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await screenIs(page, 'controls')
  const kept = await keptSettings(page)
  const [place] = kept.touch as { from: string; across: number; up: number }[]
  // On the 8 px grid from its corner (step 10c, criterion 16; was every 4% of the picture): dragged past the middle of
  // the safe box, the stick is a control of the right side, measured from the bottom right corner.
  expect(place?.from).toBe('right')
  expect([(place?.across ?? 1) % 8, (place?.up ?? 1) % 8]).toEqual([0, 0])
  expect(Math.abs((place?.across ?? 0) - (safe.x + safe.width - stage.width * 0.51))).toBeLessThanOrEqual(4)
  expect(Math.abs((place?.up ?? 0) - (safe.y + safe.height - stage.height * 0.49))).toBeLessThanOrEqual(4)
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

test('16: a move button moves a control 8 px; a turn with the editor open keeps the draft and every control whole (step 10c)', async ({
  page,
  game,
}) => {
  await open(page, game)
  await page.evaluate(() => {
    const a = window['__automata']
    for (const e of ['skip', 'settings', 'controls', 'move-controls']) a.send(e)
  })
  await screenIs(page, 'move-controls')
  const stick = page.locator('button.pad.stick')
  const middle = async (): Promise<[number, number]> => {
    const box = (await stick.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }
    return [box.x + box.width / 2, box.y + box.height / 2]
  }
  const [x, y] = await middle()
  await page.getByRole('button', { name: /: Right$/ }).click()
  await page.getByRole('button', { name: /: Up$/ }).click()
  const [movedX, movedY] = await middle()
  expect([movedX - x, movedY - y]).toEqual([8, -8])

  // Turned with the editor open: still the editor, nothing kept yet, every control whole inside the safe box.
  const stage = page.viewportSize() ?? { width: 0, height: 0 }
  await page.setViewportSize({ width: stage.height, height: stage.width })
  await screenIs(page, 'move-controls')
  expect((await keptSettings(page)).touch ?? []).toEqual([])
  await expect
    .poll(async () => {
      const safe = (await page.locator('.automata-shell .touch').boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }
      const pads = await page
        .locator('button.pad')
        .evaluateAll((all) => all.map((pad) => pad.getBoundingClientRect().toJSON()))
      return pads.every(
        (pad) =>
          pad.left >= safe.x - 0.5 &&
          pad.top >= safe.y - 0.5 &&
          pad.right <= safe.x + safe.width + 0.5 &&
          pad.bottom <= safe.y + safe.height + 0.5,
      )
    })
    .toBe(true)
  // The draft moved with the turn: Save keeps the stick 8 px further in and 8 px further up from its corner.
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await screenIs(page, 'controls')
  const [place] = (await keptSettings(page)).touch as { from: string; across: number; up: number }[]
  expect(place).toMatchObject({ from: 'left', across: 84, up: 84 })
})
