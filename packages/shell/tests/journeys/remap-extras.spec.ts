import { ratio, toRgb } from '../lib/contrast.ts'
// Step 4, criteria 1 to 6: an action with up to three keys, nothing left without a key, one row put back, a line that
// says what each change did, the reserved keys, and a firm stick push that binds where drift never does.
import type { Page } from '@playwright/test'
import {
  expect,
  framed,
  pressBy,
  frames,
  keptSettings,
  open,
  openSection,
  padHold,
  padPress,
  padStandIn,
  players,
  screenIs,
  stickPush,
  test,
} from '../lib/fixture.ts'

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const ticks = (page: Page, n: number): Promise<void> =>
  page
    .evaluate(() => window['__automata'].state().tick)
    .then((from) => page.waitForFunction(([f, m]) => window['__automata'].state().tick >= f + m, [from, n] as const))
    .then(() => undefined)
const isTouch = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)
const status = (page: Page) => page.locator('.automata-shell .controls-status')

/** Opens the Controls screen by the flow's own events, and its key rows' drop-down (`heading`, step 8). */
async function toControls(page: Page, heading = 'Your keys'): Promise<void> {
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['skip', 'settings', 'controls']) await send(page, event)
  await screenIs(page, 'controls')
  await openSection(page, heading)
}

/** From the Controls screen into play, and how many ticks Jump was held while `key` was held. */
async function jumpsWith(page: Page, key: string): Promise<number> {
  const before = (await players(page))[0]?.jumping ?? 0
  await page.keyboard.down(key)
  await ticks(page, 10)
  await page.keyboard.up(key)
  await ticks(page, 2)
  return ((await players(page))[0]?.jumping ?? 0) - before
}

test('1, 2, 4: Jump takes a second and a third key, each jumps, and the line says what each change did', async ({
  page,
  game,
}) => {
  await open(page, game)
  test.skip(await isTouch(page), 'keys are walked on the computer')
  await toControls(page)
  await expect(status(page)).toHaveText('')
  await expect(page.getByRole('button', { name: 'Jump: Space' })).toBeVisible()
  await page.getByRole('button', { name: 'Jump: Add a key' }).click()
  await page.keyboard.press('KeyJ')
  await expect(page.getByRole('button', { name: 'Jump: J' })).toBeVisible()
  await expect(status(page)).toHaveText('Jump is now on J.')
  await page.getByRole('button', { name: 'Jump: Add a key' }).click()
  await page.keyboard.press('KeyK')
  await expect(page.getByRole('button', { name: 'Jump: K' })).toBeVisible()
  // Three keys: no room for a fourth.
  await expect(page.getByRole('button', { name: 'Jump: Add a key' })).toHaveCount(0)
  // A key in the place of the second one.
  await page.getByRole('button', { name: 'Jump: J' }).click()
  await page.keyboard.press('KeyL')
  await expect(page.getByRole('button', { name: 'Jump: L' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Jump: J' })).toHaveCount(0)
  const kept = (await keptSettings(page)).bindings as { keys: Record<string, string[]> }[]
  expect(kept[0]?.keys.jump).toEqual(['Space', 'KeyL', 'KeyK'])

  // Adding a key Move holds alone is refused in words: Move needs it.
  await page.getByRole('button', { name: 'Put Jump back' }).click()
  await expect(status(page)).toHaveText('Jump is back to how it came.')
  await page.getByRole('button', { name: 'Jump: Add a key' }).click()
  await page.keyboard.press('ArrowLeft')
  await expect(status(page)).toHaveText('Move needs ←. Give Move another key first.')
  await expect(page.getByRole('button', { name: 'Jump: ←' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Jump: Add a key' }).click()
  await page.keyboard.press('KeyJ')
  await send(page, 'back')
  await send(page, 'back')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  expect(await jumpsWith(page, 'KeyJ')).toBeGreaterThan(5)
  expect(await jumpsWith(page, 'Space')).toBeGreaterThan(5)
})

test('3: "Put Jump back" puts back only Jump, and Move takes its own key back from Jump', async ({ page, game }) => {
  await open(page, game)
  test.skip(await isTouch(page), 'keys are walked on the computer')
  await toControls(page)
  await page.getByRole('button', { name: 'Jump: Space' }).click()
  await page.keyboard.press('ArrowLeft')
  await expect(status(page)).toHaveText('Jump and Move swapped.')
  await expect(page.locator('.item.bind').first()).toContainText('Left Space')
  // A row is put back by a reset icon, not words (owner 2026-12-08); the words are only its name, with no caption.
  const reset = page.getByRole('button', { name: 'Put Jump back' })
  await expect(reset).toHaveText('')
  await expect(reset.locator('svg.icon')).toBeVisible()
  await expect(reset).not.toHaveAttribute('title')
  const size = await reset.boundingBox()
  expect(Math.min(size?.width ?? 0, size?.height ?? 0)).toBeGreaterThanOrEqual(44)
  // By keys, so the caps go on showing keys.
  await reset.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Jump: Space' })).toBeVisible()
  await expect(page.locator('.item.bind').first()).toContainText('Arrows')
  const kept = (await keptSettings(page)).bindings as { keys: Record<string, string[]> }[]
  expect(kept[0]?.keys).toEqual({ move: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], jump: ['Space'] })
  await page.getByRole('button', { name: 'Put the controls back' }).click()
  await expect(status(page)).toHaveText('All the controls are back to how they came.')
})

/** Each Controls row as drawn: where its reset icon is, and whether any two of its name, caps and icon overlap. */
const rowsDrawn = (page: Page) =>
  page.locator('.item.bind').evaluateAll((all) =>
    all.map((row) => {
      const box = row.getBoundingClientRect()
      const name = (row.querySelector('.lbl') as HTMLElement).getBoundingClientRect()
      const icon = (row.querySelector('.reset') as HTMLElement).getBoundingClientRect()
      const parts = [...row.querySelectorAll('.lbl, .key, .reset')].map((part) => part.getBoundingClientRect())
      const overlaps = parts.flatMap((one, i) =>
        parts
          .slice(i + 1)
          .filter((two) => Math.min(one.right, two.right) - Math.max(one.left, two.left) > 0.5)
          .filter((two) => Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > 0.5),
      )
      return {
        fromRight: Math.round(box.right - icon.right),
        onNameLine: icon.top < name.bottom && icon.bottom > name.top,
        inside: icon.left >= box.left && icon.right <= box.right,
        overlaps: overlaps.length,
        spills: [...row.querySelectorAll('.key')].filter((cap) => cap.scrollWidth > cap.clientWidth + 1).length,
      }
    }),
  )

/** Every row's icon at the same right end, on its name's line, inside the row, and nothing in a row drawn over another. */
function expectPlaced(rows: Awaited<ReturnType<typeof rowsDrawn>>): void {
  expect(rows.length).toBe(2)
  const [first] = rows
  for (const row of rows) {
    expect(row.onNameLine).toBe(true)
    expect(row.inside).toBe(true)
    expect(row.overlaps).toBe(0)
    expect(row.spills).toBe(0)
    expect(Math.abs(row.fromRight - (first?.fromRight ?? 0))).toBeLessThanOrEqual(1)
    expect(row.fromRight).toBeLessThanOrEqual(48)
  }
}

for (const [language, textSize] of [
  ['en', 0],
  ['es', 0],
  ['es', 1],
  ['es', 2],
] as const)
  test(`3: each row's reset icon sits at the row's right end, on its name's line (${language}, text ${textSize})`, async ({
    page,
    game,
  }) => {
    await page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), {
      language,
      languagePicked: true,
      textSize,
    })
    await open(page, game)
    // A key pressed tells a phone it has keys, so the key rows show there too.
    await page.keyboard.press('Shift')
    await toControls(page, language === 'es' ? 'Tus teclas' : 'Your keys')
    // Jump's row as it first opens: Space and "Add a key".
    await expect(page.locator('.item.bind').nth(1).locator('.key')).toHaveCount(2)
    expectPlaced(await rowsDrawn(page))
    // Jump's row at its fullest: Space, a second key and "Add a key".
    await page.locator('.item.bind').nth(1).locator('.key').last().click()
    await page.keyboard.press('KeyX')
    await expect(page.locator('.item.bind').nth(1).locator('.key')).toHaveCount(3)
    expectPlaced(await rowsDrawn(page))
  })

test('5: while Jump waits, Escape leaves it as it was and stays, Tab is refused and it keeps waiting', async ({
  page,
  game,
}) => {
  await open(page, game)
  test.skip(await isTouch(page), 'keys are walked on the computer')
  await toControls(page)
  await page.getByRole('button', { name: 'Jump: Space' }).click()
  await page.keyboard.press('Tab')
  await expect(status(page)).toHaveText("Tab can't be used: it moves between buttons. Press another key.")
  await expect(page.getByRole('button', { name: 'Jump: Press a key…' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(status(page)).toHaveText('Left as it was.')
  await expect(page.getByRole('button', { name: 'Jump: Space' })).toBeVisible()
  await screenIs(page, 'controls')
})

test('5, 6: on a pad, Start is refused, B leaves it, and a firm stick push from rest binds while drift never does', async ({
  page,
  game,
}) => {
  await padStandIn(page)
  await open(page, game)
  test.skip(await isTouch(page), 'the pad is walked on the computer')
  await toControls(page)
  // A pad press makes the caps show the pad's buttons.
  await page.getByRole('button', { name: 'Jump: Space' }).focus()
  await padPress(page, 0)
  await expect(page.getByRole('button', { name: 'Jump: Press a key…' })).toBeVisible()
  await padPress(page, 9)
  await expect(status(page)).toHaveText("Start can't be used: it pauses the game. Press another button.")
  await expect(page.getByRole('button', { name: 'Jump: Press a key…' })).toBeVisible()
  // Drift: a stick resting at 0.3 for three seconds binds nothing.
  await stickPush(page, 0, -0.3)
  await page.waitForTimeout(3000)
  await expect(page.getByRole('button', { name: 'Jump: Press a key…' })).toBeVisible()
  // A firm push from rest binds that way of the stick, and the focus stays on the waiting row.
  await stickPush(page, 0, 0)
  await stickPush(page, 0, -0.8)
  await expect(page.getByRole('button', { name: 'Jump: Left stick up' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Jump: Left stick up' })).toBeFocused()
  await stickPush(page, 0, 0)
  const kept = (await keptSettings(page)).bindings as { pad: Record<string, string[]> }[]
  expect(kept[0]?.pad.jump).toEqual(['axis:1:-'])

  // A stick already pushed when the wait begins binds nothing until it has come back to rest.
  await page.getByRole('button', { name: 'Jump: Left stick up' }).focus()
  await page.evaluate(() => {
    // The stick and A go down on the same frame, so the push is there before the wait begins.
    const pad = (window as unknown as Record<string, { axes: number[]; buttons: { pressed: boolean }[] }>)['__pad']
    if (!pad) return
    pad.axes = [0, 0.8, 0, 0]
    const a = pad.buttons[0]
    if (a) a.pressed = true
  })
  await frames(page, 3)
  await padHold(page, 0, false)
  await frames(page, 10)
  await expect(page.getByRole('button', { name: 'Jump: Press a key…' })).toBeVisible()
  await padPress(page, 1)
  await expect(status(page)).toHaveText('Left as it was.')
  await stickPush(page, 0, 0)
})

for (const way of ['keys', 'pad'] as const)
  test(`G25 G26 G28: swap and reset a horizontal stick in Most contrast by ${way}`, async ({ page, served }) => {
    const copy = await framed(
      served.built,
      { controlsBanner: true },
      {
        start: 'own',
        actions: [
          { id: 'move', label: 'move', kind: 'stick', axis: 'horizontal', keys: ['KeyA', 'KeyD'], pad: ['stick:left'] },
          { id: 'jump', label: 'jump', kind: 'button', keys: ['Space'], pad: ['button:0'] },
        ],
      },
    )
    try {
      const pad = way === 'pad'
      if (pad) await padStandIn(page)
      // A pad can reset a saved keyboard swap, but cannot itself send a keyboard code.
      await page.addInitScript(
        (swapped) =>
          localStorage.setItem(
            'automata:test-game:settings',
            JSON.stringify({
              contrast: 2,
              languagePicked: true,
              bindings: [
                {
                  keys: {
                    move: [swapped ? 'Space' : 'KeyA', 'KeyD', 'KeyW', 'KeyS'],
                    jump: [swapped ? 'KeyA' : 'Space'],
                  },
                  pad: { move: ['stick:left'], jump: ['button:0'] },
                  tap: [],
                },
              ],
            }),
          ),
        pad,
      )
      await open(page, copy.url)
      await send(page, 'skip')
      await pressBy(page, way, 'Settings')
      await pressBy(page, way, 'Controls')
      await openSection(page, pad ? 'Your buttons' : 'Your keys', way)
      const held = page.locator('span.key.held')
      await expect(held).toHaveText(pad ? 'Left Space, right D' : 'Left A, right D')
      expect(await held.evaluate((element) => element.tabIndex)).toBe(-1)
      expectPlaced(await rowsDrawn(page))
      for (const [ink, fill] of await page
        .locator('.bind .key')
        .evaluateAll((caps) =>
          caps.map((cap) => [getComputedStyle(cap).color, getComputedStyle(cap.querySelector('.body')!).fill] as const),
        ))
        expect(ratio(toRgb(ink), toRgb(fill))).toBeGreaterThanOrEqual(4.5)
      await pressBy(page, way, /^Jump:/)
      if (pad) await padPress(page, 2)
      else await page.keyboard.press('KeyA')
      await expect(held).toHaveText('Left Space, right D')
      await expect(page.locator('.bind button.key').first()).toHaveText(pad ? 'Pad 3' : 'A')
      await send(page, 'back')
      await send(page, 'back')
      await send(page, 'new-game')
      const cap = page.locator('.automata-controls-banner .slide').last().locator('kbd').first()
      await expect(cap).toHaveText('Left Space, right D')
      await send(page, 'pause')
      await pressBy(page, way, 'Settings')
      await pressBy(page, way, 'Controls')
      await openSection(page, pad ? 'Your buttons' : 'Your keys', way)
      await pressBy(page, way, 'Put Jump back')
      await expect(held).toHaveText('Left A, right D')
      expect((await keptSettings(page)).bindings).toMatchObject([
        { keys: { move: ['KeyA', 'KeyD'], jump: ['Space'] }, pad: { jump: ['button:0'] } },
      ])
    } finally {
      await copy.close()
    }
  })
