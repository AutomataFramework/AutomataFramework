// The Accessibility screen, by touch alone, by a pad alone and by keys alone: each preset turns its settings on, any
// setting can be changed after it, the choices come back after a reload, and a preset turned off puts back only what
// it changed.
import {
  backBy,
  expect,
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
