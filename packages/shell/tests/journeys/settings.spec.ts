// The settings journey: every setting walked by touch alone, by a pad alone (the test's stand-in pad) and by keys
// alone, on each profile, then a reload that keeps every choice. Touch cannot press a key, so by touch the remap is left
// to the other two ways; everything else is the same.
import {
  backBy,
  expect,
  focusBy,
  keptSettings,
  open,
  openSection,
  padPress,
  padStandIn,
  pressBy,
  reopened,
  screenIs,
  test,
} from '../lib/fixture.ts'

// A key pressed the moment a screen opens, before the page draws its next frame, must count. The shell used to put the
// focus on the new screen a frame late, which undid an arrow pressed in that gap: the settings and pause journeys
// failed now and then when the keys came quickly.
test('an arrow pressed the moment a screen opens is kept', async ({ page, game }) => {
  await open(page, game)
  await screenIs(page, 'splash')
  await page.keyboard.press('Enter')
  await screenIs(page, 'menu')
  await focusBy(page, 'keys', 'Settings')
  const focused = await page.evaluate(async () => {
    // Enter on a button presses it; then the down arrow comes as soon as the new screen is in the page.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    ;(document.activeElement as HTMLElement).click()
    for (let n = 0; n < 20 && document.querySelector('h1')?.textContent !== 'Settings'; n += 1)
      // oxlint-disable-next-line no-await-in-loop -- only microtasks pass, never a frame
      await Promise.resolve()
    if (document.querySelector('h1')?.textContent !== 'Settings') return 'the settings screen never came'
    // A tap: the arrow goes down and comes up again, as a person's key does. A key never let go is held, and a held
    // arrow repeats after the shell's wait (`repeatDelayMs`): on a slow first frame (a cold WebKit worker) that repeat
    // moved on to "Controls" before the check.
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    document.activeElement?.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown', bubbles: true }))
    // A frame slower than the repeat's wait, on purpose, so a held arrow would show here every time, not now and then.
    const slowFrameEnds = performance.now() + 900
    while (performance.now() < slowFrameEnds) {
      // The page is kept busy, as on a slow machine.
    }
    // Two frames later, the arrow's move must still stand.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const e = document.activeElement
    return (e?.getAttribute('aria-label') ?? e?.textContent ?? '').replace(/\s+/g, ' ').trim()
  })
  expect(focused).toMatch(/^Sound/)
})

// The same race for a pad. The pad is read once a frame by the game loop, whose next frame was asked for before a
// screen opened by a key or a click asked for its focus, so the loop reads the pad first in that frame: a d-pad press
// read there used to move the focus and then be undone by the late focus.
test('a pad press on the first frame after a screen opens is kept', async ({ page, game }) => {
  await padStandIn(page)
  await open(page, game)
  await screenIs(page, 'splash')
  await padPress(page, 0)
  await screenIs(page, 'menu')
  await focusBy(page, 'pad', 'Settings')
  const focused = await page.evaluate(async () => {
    const pad = (window as unknown as Record<string, { buttons: { pressed: boolean; value: number }[] }>)['__pad']
    const down = pad?.buttons[13]
    if (!down) return 'the stand-in pad is missing'
    // The focused Settings button is pressed outside the pad's frame; the d-pad down is held as soon as the new
    // screen is in the page, so the very next frame reads it.
    ;(document.activeElement as HTMLElement).click()
    for (let n = 0; n < 20 && document.querySelector('h1')?.textContent !== 'Settings'; n += 1)
      // oxlint-disable-next-line no-await-in-loop -- only microtasks pass, never a frame
      await Promise.resolve()
    if (document.querySelector('h1')?.textContent !== 'Settings') return 'the settings screen never came'
    Object.assign(down, { pressed: true, value: 1 })
    // Two frames later the d-pad's move must still stand; then the d-pad is let go.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    Object.assign(down, { pressed: false, value: 0 })
    const e = document.activeElement
    return (e?.getAttribute('aria-label') ?? e?.textContent ?? '').replace(/\s+/g, ' ').trim()
  })
  expect(focused).toMatch(/^Sound/)
})

for (const way of ['touch', 'pad', 'keys'] as const) {
  test(`every setting by ${way} alone, kept after a reload`, async ({ page, game }) => {
    await padStandIn(page)
    await open(page, game)
    const touch = await page.evaluate(() => 'ontouchstart' in window)
    test.skip(way === 'touch' && !touch, 'this profile has no touch screen')

    // The splash skips on a tap, A, or any key.
    await screenIs(page, 'splash')
    if (way === 'touch') await page.locator('.splash').tap()
    else if (way === 'pad') await padPress(page, 0)
    else await page.keyboard.press('Enter')
    await screenIs(page, 'menu')
    await pressBy(page, way, 'Settings')
    await screenIs(page, 'settings')

    // Language: Spanish, then back to English, each kept when "Keep it?" asks (step 7).
    await pressBy(page, way, 'Language')
    await screenIs(page, 'language')
    await pressBy(page, way, 'Español')
    await pressBy(page, way, 'Seguir en Español')
    await expect(page.getByRole('heading', { name: 'Idioma' })).toBeVisible()
    await pressBy(page, way, 'English')
    await pressBy(page, way, 'Keep English')
    await expect(page.getByRole('heading', { name: 'Language' })).toBeVisible()
    await backBy(page, way)
    await screenIs(page, 'settings')

    // Sound: the Everything slider moves, and Mute turns on.
    await pressBy(page, way, 'Sound')
    await screenIs(page, 'sound')
    const master = page.getByRole('slider', { name: 'Everything' })
    if (way === 'touch') {
      const box = await master.boundingBox()
      await master.tap({ position: { x: 14 + ((box?.width ?? 0) - 28) * 0.2, y: (box?.height ?? 0) / 2 } })
    } else {
      await focusBy(page, way, 'Everything')
      for (let n = 0; n < 2; n += 1)
        // oxlint-disable-next-line no-await-in-loop -- one step at a time
        await (way === 'pad' ? padPress(page, 15) : page.keyboard.press('ArrowRight'))
    }
    await expect.poll(async () => (await keptSettings(page)).master).toBe(way === 'touch' ? 20 : 90)
    await pressBy(page, way, 'Mute all sound')
    await expect(page.getByRole('switch', { name: /Mute all sound/ })).toHaveAttribute('aria-checked', 'true')
    await backBy(page, way)
    await screenIs(page, 'settings')

    // Controls: Jump gets a new key (or pad button), and Jump is set to tap instead of hold.
    await pressBy(page, way, 'Controls')
    await screenIs(page, 'controls')
    if (way !== 'touch') {
      await openSection(page, way === 'pad' ? 'Your buttons' : 'Your keys', way)
      await pressBy(page, way, /^Jump: (?!Add a key)/)
      await expect(page.getByRole('button', { name: 'Jump: Press a key…' })).toBeVisible()
      if (way === 'pad') await padPress(page, 3)
      else await page.keyboard.press('KeyJ')
      await expect(page.getByRole('button', { name: way === 'pad' ? 'Jump: Pad 4' : 'Jump: J' })).toBeVisible()
    }
    await pressBy(page, way, 'Tap instead of hold')
    await expect(page.getByRole('switch', { name: /^Tap instead of hold/ })).toHaveAttribute('aria-checked', 'true')

    // The on-screen controls: the stick one size bigger and one step to the right.
    await pressBy(page, way, 'Move the on-screen buttons')
    await screenIs(page, 'move-controls')
    await pressBy(page, way, 'Move: Bigger')
    await pressBy(page, way, 'Move: Right')
    await expect(page.locator('button.pad.picked')).toContainText('Move · Big')
    await pressBy(page, way, 'Save')
    await screenIs(page, 'controls')
    await backBy(page, way)
    await screenIs(page, 'settings')

    // On the Accessibility screen the three steps go up one level each; back on Settings the frame count goes on.
    await pressBy(page, way, 'Accessibility')
    await screenIs(page, 'accessibility')
    await openSection(page, 'Seeing', way)
    await pressBy(page, way, 'Bigger text: More')
    await pressBy(page, way, 'More contrast: More')
    await openSection(page, 'Playing', way)
    await pressBy(page, way, 'Less motion: More')
    await backBy(page, way)
    await screenIs(page, 'settings')
    await pressBy(page, way, 'Show frame count')
    await expect(page.locator('.fps')).toBeVisible()

    const check = async (): Promise<void> => {
      const kept = await keptSettings(page)
      expect([kept.textSize, kept.contrast, kept.motion, kept.frameCounter, kept.mute]).toEqual([1, 1, 1, true, true])
      expect(kept.master).toBe(way === 'touch' ? 20 : 90)
      expect(kept.language).toBe('en')
      const bindings = kept.bindings as {
        keys: Record<string, string[]>
        pad: Record<string, string[]>
        tap: string[]
      }[]
      expect(bindings[0]?.tap).toEqual(['jump'])
      if (way === 'keys') expect(bindings[0]?.keys.jump).toEqual(['KeyJ'])
      if (way === 'pad') expect(bindings[0]?.pad.jump).toEqual(['button:3'])
      // Kept from the safe box's bottom left corner (step 10c): one 8 px step right of its first 76 px.
      const [stick] = kept.touch as { from: string; across: number; size: number }[]
      expect(stick?.size).toBe(1.25)
      expect(stick?.from).toBe('left')
      expect(stick?.across).toBeGreaterThan(76)
      await expect(page.locator('.automata-shell')).toHaveClass(/text-1 contrast-1 motion-1/)
      await expect(page.locator('.fps')).toBeVisible()
    }
    await check()
    await page.reload()
    await reopened(page)
    await check()
  })
}
