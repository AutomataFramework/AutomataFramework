// The Accessibility screen, by touch alone, by a pad alone and by keys alone: each preset turns its settings on, any
// setting can be changed after it, the choices come back after a reload, and a preset turned off puts back only what
// it changed.
import type { Page } from '@playwright/test'
import {
  backBy,
  expect,
  framed,
  keptSettings,
  open,
  openSection,
  padPress,
  padStandIn,
  pressBy,
  reopened,
  screenIs,
  sixButtons,
  test,
  withSixButtons,
} from '../lib/fixture.ts'
import { fit } from '../lib/notice-page.ts'

const on = (name: string) => ({ name: new RegExp(`^${name}`) })

for (const way of ['touch', 'pad', 'keys'] as const) {
  test(`every Accessibility preset by ${way} alone works, can be changed after, is kept, and goes back off`, async ({
    page,
    game,
  }) => {
    await padStandIn(page)
    await open(page, game)
    const touch = await page.evaluate(() => 'ontouchstart' in window)
    test.skip(way === 'touch' && !touch, 'this profile has no touch screen')
    test.skip(way === 'keys' && touch, 'keys are walked on the computer')

    await screenIs(page, 'splash')
    if (way === 'touch') await page.locator('.splash').tap()
    else if (way === 'pad') await padPress(page, 0)
    else await page.keyboard.press('Enter')
    await screenIs(page, 'menu')
    await pressBy(page, way, 'Settings')
    await pressBy(page, way, 'Accessibility')
    await screenIs(page, 'accessibility')
    const shell = page.locator('.automata-shell')

    // Help seeing: bigger words, stronger colours, menus read out loud and helper sounds. Step 8: the presets are in
    // "Quick help" and the rows they set in the other drop-downs, each opened first.
    await openSection(page, 'Quick help', way)
    await pressBy(page, way, 'Help seeing')
    await expect(page.getByRole('switch', on('Help seeing'))).toHaveAttribute('aria-checked', 'true')
    await expect(shell).toHaveClass(/text-2 contrast-1/)
    await openSection(page, 'Hearing and speech', way)
    await expect(page.getByRole('switch', on('Read menus out loud'))).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('switch', on('Helper sounds'))).toHaveAttribute('aria-checked', 'true')
    // A preset is a starting point: one step smaller, and the preset stays on.
    await openSection(page, 'Seeing', way)
    await pressBy(page, way, 'Bigger text: Less')
    await expect(shell).toHaveClass(/text-1 contrast-1/)
    await openSection(page, 'Quick help', way)
    await expect(page.getByRole('switch', on('Help seeing'))).toHaveAttribute('aria-checked', 'true')

    // Help hearing: sounds shown as words. Help with buttons: tap instead of hold, the biggest on-screen buttons.
    await pressBy(page, way, 'Help hearing')
    await openSection(page, 'Hearing and speech', way)
    await expect(page.getByRole('switch', on('Show sounds as words'))).toHaveAttribute('aria-checked', 'true')
    await openSection(page, 'Quick help', way)
    await pressBy(page, way, 'Help with buttons')
    await expect(page.getByRole('switch', on('Help with buttons'))).toHaveAttribute('aria-checked', 'true')

    const check = async (): Promise<void> => {
      const kept = await keptSettings(page)
      expect(kept.presets).toEqual(['seeing', 'hearing', 'buttons'])
      expect([kept.textSize, kept.contrast, kept.narrate, kept.soundCues, kept.captions]).toEqual([
        1,
        1,
        true,
        true,
        true,
      ])
      const bindings = kept.bindings as { tap: string[] }[]
      expect(bindings[0]?.tap).toEqual(['jump'])
      expect((kept.touch as { size: number }[]).map((place) => place.size)).toEqual([1.5, 1.5])
    }
    await check()
    await page.reload()
    await reopened(page)
    await check()

    // Off again: Help seeing puts back the colours, reading and sounds it set; the text size the player chose after it
    // stays as they left it, and the other presets stay as they are.
    await page.evaluate(() => {
      const a = window['__automata']
      for (const e of ['skip', 'settings', 'accessibility']) a.send(e)
    })
    await screenIs(page, 'accessibility')
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await openSection(page, 'Quick help', way)
    await pressBy(page, way, 'Help seeing')
    await expect(page.getByRole('switch', on('Help seeing'))).toHaveAttribute('aria-checked', 'false')
    await expect(shell).toHaveClass(/text-1 contrast-0/)
    const kept = await keptSettings(page)
    expect([kept.narrate, kept.soundCues, kept.captions, kept.presets]).toEqual([
      false,
      false,
      true,
      ['hearing', 'buttons'],
    ])
    await backBy(page, way)
    await screenIs(page, 'settings')
  })
}

// Step 10c, criterion 12: six buttons with Help with buttons on. The layout grows as one around its corners, and is
// shown at the biggest size that fits: no two controls meet and none is under 44 px.
type Rect = { left: number; top: number; right: number; bottom: number; width: number }
const pads = (page: Page): Promise<Rect[]> =>
  page.locator('button.pad').evaluateAll((all) => all.map((pad) => pad.getBoundingClientRect().toJSON() as Rect))
const meeting = (rects: Rect[]): string[] =>
  rects.flatMap((one, index) =>
    rects
      .slice(index + 1)
      // Controls are round: two meet when their circles do (the arc mockup).
      .filter(
        (two) =>
          Math.sqrt(
            (one.left + one.width / 2 - two.left - two.width / 2) ** 2 +
              (one.top + one.width / 2 - two.top - two.width / 2) ** 2,
          ) <
          (one.width + two.width) / 2,
      )
      .map(() => `${index} meets another`)
      .concat(one.width < 44 ? [`${index} is ${one.width} px`] : []),
  )
async function inPlay(page: Page): Promise<Rect[]> {
  await page.evaluate(() => {
    for (const e of ['skip', 'new-game']) window['__automata'].send(e)
  })
  await screenIs(page, 'play')
  await expect(page.locator('button.pad')).toHaveCount(7)
  return pads(page)
}
/** Turns Help with buttons on or off from a fresh page, and opens the page again. */
async function helpWithButtons(page: Page): Promise<void> {
  await page.reload()
  await reopened(page)
  await page.evaluate(() => {
    for (const e of ['skip', 'settings', 'accessibility']) window['__automata'].send(e)
  })
  await screenIs(page, 'accessibility')
  await openSection(page, 'Quick help')
  await page.getByRole('switch', on('Help with buttons')).click()
  await page.reload()
  await reopened(page)
}

// Each control's width: Help with buttons may draw it bigger, never smaller.
const widths = (controls: { width: number }[]) => controls.map((one) => Math.round(one.width))
const noneSmaller = (now: { width: number }[], first: { width: number }[]) =>
  widths(now).filter((width, at) => width < (widths(first)[at] ?? 0))

test('six buttons with Help with buttons: none meet or shrink upright or in the 212 px box; sideways the main is 120 px, the others 100; off puts them back', async ({
  page,
  served,
}) => {
  const copy = await withSixButtons(served.built)
  const box = await framed(served.built, { controlsBanner: true, topBar: {} }, { start: 'own', actions: sixButtons })
  try {
    await page.setViewportSize({ width: 360, height: 640 })
    await open(page, copy.url, '?touch')
    const uprightBefore = await inPlay(page)
    await page.setViewportSize({ width: 640, height: 360 })
    await page.reload()
    await reopened(page)
    const before = await inPlay(page)
    await helpWithButtons(page)
    const sideways = await inPlay(page)
    expect(meeting(sideways)).toEqual([])
    // The arc drawn at the biggest size (the bigger-size mockup).
    expect(widths(sideways.slice(1))).toEqual([120, 100, 100, 100, 100, 100])

    await page.setViewportSize({ width: 360, height: 640 })
    await page.reload()
    await reopened(page)
    const upright = await inPlay(page)
    expect(meeting(upright)).toEqual([])
    expect(noneSmaller(upright, uprightBefore)).toEqual([])

    // Turned off, every control is back where and how big it was.
    await page.setViewportSize({ width: 640, height: 360 })
    await helpWithButtons(page)
    expect(await inPlay(page)).toEqual(before)

    await open(page, box.url, '?touch')
    await helpWithButtons(page)
    await fit(page, { name: 'short frame', viewport: { width: 640, height: 360 }, framed: 212 })
    await expect(page.locator('.automata-shell')).toHaveCSS('height', '212px')
    expect(meeting(await inPlay(page))).toEqual([])
  } finally {
    await copy.close()
    await box.close()
  }
})

// Critic C, I1 (criterion 16): in the 212 px box with Help with buttons on, the layout is shown a size smaller than it
// is kept. In the editor a dragged button is still drawn under the finger, and a move button still moves it 8 px.
test('six buttons with Help with buttons in the 212 px box, shown smaller: a dragged Run is drawn under the finger; Right moves it 8 px', async ({
  page,
  served,
}) => {
  const box = await framed(served.built, { controlsBanner: true, topBar: {} }, { start: 'own', actions: sixButtons })
  try {
    await page.setViewportSize({ width: 640, height: 360 })
    await open(page, box.url, '?touch')
    await helpWithButtons(page)
    await page.evaluate(() => {
      for (const e of ['skip', 'settings', 'controls', 'move-controls']) window['__automata'].send(e)
    })
    await screenIs(page, 'move-controls')
    // Start on the keyboard and mouse slide so the first mouse movement won't resize the editor mid-drag.
    await page.keyboard.press('Shift')
    await expect(page.locator('.automata-shell')).toHaveCSS('height', '212px')
    // Run, low on the arc: in this short box the editor's panel lies over the arc's upper buttons.
    const run = page.locator('button.pad').nth(2)
    const width = async (): Promise<number> => Math.round((await run.boundingBox())?.width ?? 0)
    const middle = async (): Promise<[number, number]> => {
      const at = (await run.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }
      return [at.x + at.width / 2, at.y + at.height / 2]
    }
    // Shown smaller than kept (1.25, 100 px): the box holds the grown arc only at the first sizes (Run 60 px).
    const [, , keptRun] = (await keptSettings(page)).touch as { size: number }[]
    expect([keptRun?.size, await width()]).toEqual([1.25, 60])
    // Dragged one grid step to the right: drawn where the finger let go, at whatever size the layout is shown then.
    const [fromX, fromY] = await middle()
    const [toX, toY] = [fromX + 8, fromY]
    await page.mouse.move(fromX, fromY)
    await page.mouse.down()
    await page.mouse.move(toX, toY, { steps: 5 })
    await page.mouse.up()
    const [atX, atY] = await middle()
    expect(Math.hypot(atX - toX, atY - toY)).toBeLessThanOrEqual(4)
    await page.getByRole('button', { name: /: Right$/ }).click()
    const [pushedX, pushedY] = await middle()
    expect([Math.round(pushedX - atX), Math.round(pushedY - atY)]).toEqual([8, 0])
  } finally {
    await box.close()
  }
})
