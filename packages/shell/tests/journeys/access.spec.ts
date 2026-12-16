// What the settings and saves promise, each checked on its own: every button is big, named and shows its focus
// (criterion 2); the sound sliders set the volumes (4); a remap and tap-instead-of-hold survive a reload (5); a save
// comes back the same through a reload and through a file (7); two players have their own keys and marks (10); and a pad
// that goes away pauses and says whose it was (review focus 3).
import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import {
  choose,
  continueNewest,
  expect,
  frames,
  keptSettings,
  open,
  openSection,
  padPress,
  padStandIn,
  players,
  reopened,
  screenIs,
  test,
} from '../lib/fixture.ts'

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const ticks = (page: Page, n: number): Promise<void> =>
  page
    .evaluate(() => window['__automata'].state().tick)
    .then((from) => page.waitForFunction(([f, m]) => window['__automata'].state().tick >= f + m, [from, n] as const))
    .then(() => undefined)

// oxlint-disable consistent-function-scoping -- these helpers run inside the page, so they must be written inside it
/** Every part a person can press on the screen now, as the browser computes it, with its focus ring when focused. */
const parts = (page: Page) =>
  page.evaluate(() => {
    const rgb = (text: string): number[] => (text.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
    const lum = (c: number[]): number => {
      const [r = 0, g = 0, b = 0] = c.map((v) => {
        const x = v / 255
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (a: number[], b: number[]): number => {
      const [hi, lo] = [lum(a), lum(b)].toSorted((x, y) => y - x) as [number, number]
      return (hi + 0.05) / (lo + 0.05)
    }
    const card = document.querySelector('.screen > .shape .body')
    const behind = card ? rgb(getComputedStyle(card).fill) : [0, 0, 0]
    const all = [
      ...document.querySelectorAll<HTMLElement>(
        '.automata-shell :is(button, [role=button], input[type=range]):not([disabled])',
      ),
    ].filter((e) => e.getClientRects().length > 0 && !e.hidden)
    return all.map((e) => {
      const box = (e.closest('.slider') ?? e).getBoundingClientRect()
      const label =
        e.getAttribute('aria-label') ??
        ((e as HTMLInputElement).labels?.[0]?.textContent ?? e.textContent ?? '').replace(/\s+/g, ' ').trim()
      e.focus({ focusVisible: true } as FocusOptions)
      const ring = (e.closest('.slider') ?? e).querySelector(':scope > .shape .ring')
      const s = ring ? getComputedStyle(ring) : getComputedStyle(e)
      const width = Number.parseFloat(ring ? s.strokeWidth : s.outlineWidth) || 0
      const colour = rgb(ring ? s.stroke : s.outlineColor)
      const shown = ring ? s.stroke !== 'none' : s.outlineStyle !== 'none'
      return {
        label,
        words: (e.textContent ?? '').trim().length > 0 || e.hasAttribute('aria-label'),
        width: box.width,
        height: box.height,
        ring: shown ? width : 0,
        contrast: ratio(colour, e.closest('.touch') ? [0, 0, 0] : behind),
      }
    })
  })

test('criterion 2: every button on every screen is 44 by 44 or more, named, labelled and shows its focus', async ({
  page,
  game,
}) => {
  await open(page, game)
  const checked: string[] = []
  const check = async (screen: string): Promise<void> => {
    await screenIs(page, screen)
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
    const found = await parts(page)
    // With none found, say what the page shows instead, so a failure carries its evidence.
    const shown =
      found.length > 0 ? '' : await page.evaluate(() => document.querySelector('.automata-shell')?.innerHTML)
    expect(found.length, `${screen} has buttons; the shell shows: ${shown?.slice(0, 1500)}`).toBeGreaterThan(0)
    for (const part of found) {
      const where = `${screen}: "${part.label}"`
      expect(part.label, where).not.toBe('')
      expect(part.words, where).toBe(true)
      expect(part.width, where).toBeGreaterThanOrEqual(44)
      expect(part.height, where).toBeGreaterThanOrEqual(44)
      expect(part.ring, `${where} focus ring`).toBeGreaterThan(0)
      expect(part.contrast, `${where} focus ring contrast`).toBeGreaterThanOrEqual(3)
    }
    checked.push(screen)
  }
  await check('splash')
  await send(page, 'skip')
  await check('menu')
  await send(page, 'new-game')
  // A few steps run first, so play is not saved and Main menu asks below.
  await page.waitForFunction(() => window['__automata'].state().tick >= 5)
  await send(page, 'pause')
  await check('pause')
  await send(page, 'save')
  await check('save')
  await send(page, 'back')
  // Play is not saved, so Main menu asks first, in the shell's own dialog.
  await send(page, 'main-menu')
  await expect(page.getByRole('heading', { name: 'Leave the game?' })).toBeVisible()
  await check('pause')
  // Answered by event, not a click: a click arms the browser's Back, whose quick steps race in WebKit (see the PR).
  await send(page, 'ask-yes')
  await screenIs(page, 'menu')
  await send(page, 'continue')
  await check('saves')
  await send(page, 'back')
  await send(page, 'settings')
  await check('settings')
  for (const [event, screen] of [
    ['language', 'language'],
    ['sound', 'sound'],
    ['accessibility', 'accessibility'],
    ['controls', 'controls'],
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one screen after another
    await send(page, event)
    // oxlint-disable-next-line no-await-in-loop
    await check(screen)
    // Step 7, criterion 13, N4 (4-n): Colours, reached from Accessibility, is read too.
    if (screen === 'accessibility') {
      // oxlint-disable-next-line no-await-in-loop
      await send(page, 'colours')
      // oxlint-disable-next-line no-await-in-loop
      await check('colours')
      // oxlint-disable-next-line no-await-in-loop
      await send(page, 'back')
    }
    if (screen !== 'controls')
      // oxlint-disable-next-line no-await-in-loop
      await send(page, 'back')
  }
  await send(page, 'move-controls')
  await check('move-controls')
  await page.evaluate(() => window['__automata'].send('done'))
  for (const [event, screen] of [
    ['win', 'win'],
    ['credits', 'credits'],
  ] as const) {
    if (event === 'win') {
      // oxlint-disable-next-line no-await-in-loop
      await page.evaluate(() => {
        const a = window['__automata']
        for (const e of ['back', 'back', 'new-game', 'win']) a.send(e)
      })
    } else
      // oxlint-disable-next-line no-await-in-loop
      await send(page, event)
    // oxlint-disable-next-line no-await-in-loop
    await check(screen)
  }
  await page.evaluate(() => {
    const a = window['__automata']
    a.send('back')
    a.send('main-menu')
    a.send('new-game')
    a.send('lose')
  })
  await check('lose')
  expect(checked).toHaveLength(16)
})

test('criterion 4: the sound sliders set the volumes, and Mute sets everything to 0', async ({ page, game }) => {
  await open(page, game)
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const e of ['skip', 'settings', 'sound']) await send(page, e)
  await page.getByRole('slider', { name: 'Music' }).focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  // A slider is a loudness (step 6, owner: sound is logarithmic): 50 is 20 dB down, a gain of 0.1, and 80 is 0.398.
  // Off play the music plays at 30% of that gain, so a menu is quieter than the game.
  expect(await page.evaluate(() => window['__automata'].gain('music'))).toBeCloseTo(0.1 * 0.3, 4)
  expect(await page.evaluate(() => window['__automata'].gain('master'))).toBeCloseTo(10 ** -0.4, 4)
  await page.getByRole('switch', { name: /Mute all sound/ }).click()
  expect(await page.evaluate(() => window['__automata'].gain('master'))).toBe(0)
})

test('criterion 5: Jump remapped to J still works after a reload, and set to tap a single press holds it', async ({
  page,
  game,
}) => {
  await open(page, game)
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const e of ['skip', 'settings', 'controls']) await send(page, e)
  // A phone shows key caps once it has keys: a key pressed on it says so.
  await page.keyboard.press('Shift')
  await openSection(page, 'Your keys')
  await page.getByRole('button', { name: 'Jump: Space' }).click()
  await page.keyboard.press('KeyJ')
  await expect(page.getByRole('button', { name: 'Jump: J' })).toBeVisible()

  const jumpWith = async (key: string): Promise<number> => {
    const before = (await players(page))[0]?.jumping ?? 0
    await page.keyboard.down(key)
    await ticks(page, 10)
    await page.keyboard.up(key)
    return ((await players(page))[0]?.jumping ?? 0) - before
  }
  const play = async (): Promise<void> => {
    await page.evaluate(() => {
      const a = window['__automata']
      while (a.screen() !== 'menu' && a.screen() !== 'splash') a.send('back')
      a.send('skip')
      a.send('new-game')
    })
    await screenIs(page, 'play')
  }
  await play()
  expect(await jumpWith('KeyJ')).toBeGreaterThan(5)
  expect(await jumpWith('Space')).toBe(0)

  await page.reload()
  await reopened(page)
  await play()
  expect(await jumpWith('KeyJ')).toBeGreaterThan(5)

  // Tap instead of hold: one short press keeps Jump held until the next press.
  await page.evaluate(() => {
    const a = window['__automata']
    a.send('pause')
    a.send('settings')
    a.send('controls')
  })
  await page.getByRole('switch', { name: /Tap instead of hold/ }).click()
  await page.reload()
  await reopened(page)
  await play()
  await page.keyboard.press('KeyJ')
  const after = (await players(page))[0]?.jumping ?? 0
  await ticks(page, 20)
  expect(((await players(page))[0]?.jumping ?? 0) - after).toBeGreaterThanOrEqual(15)
  await page.keyboard.press('KeyJ')
  await ticks(page, 2)
  const stopped = (await players(page))[0]?.jumping ?? 0
  await ticks(page, 10)
  expect((await players(page))[0]?.jumping).toBe(stopped)
})

test('criterion 7: a save comes back the same after a reload and through a file; a broken file is told plainly', async ({
  page,
  game,
}) => {
  await open(page, game)
  await send(page, 'skip')
  await choose(page, 'New game')
  await page.evaluate(() => window['__automata'].feed([{ down: [], sticks: { move: [1, 0.5] } }]))
  await ticks(page, 30)
  // Pausing saves nothing: Save, then Save 1, keeps the game as it paused.
  await page.evaluate(() => window['__automata'].send('pause'))
  await screenIs(page, 'pause')
  const saved = await page.evaluate(() => window['__automata'].hash())
  await send(page, 'save')
  await screenIs(page, 'save')
  await send(page, 'save-slot-1')

  await page.reload()
  await reopened(page)
  await send(page, 'skip')
  await continueNewest(page)
  await screenIs(page, 'play')
  expect(await page.evaluate(() => window['__automata'].loaded)).toBe(saved)

  // Save a copy to this device, bring it back in: it lands in the first empty slot and loads the same. Saving over
  // Save 1 keeps the game as it is now, so that is the newest save.
  const newest = await page.evaluate(() => {
    window['__automata'].send('pause')
    return window['__automata'].hash()
  })
  await send(page, 'save')
  await screenIs(page, 'save')
  await send(page, 'save-slot-1')
  await expect(page.getByRole('heading', { name: 'Save over Save 1?' })).toBeVisible()
  await page.getByRole('button', { name: 'Save over it' }).click()
  await page.getByRole('button', { name: /^Save 1 Stars/ }).waitFor()
  await send(page, 'back')
  await screenIs(page, 'pause')
  await send(page, 'main-menu')
  await screenIs(page, 'menu')
  await send(page, 'continue')
  await screenIs(page, 'saves')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save a copy to this device' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(/^test-game-save-.*\.json$/)
  const file = readFileSync((await download.path()) ?? '', 'utf8')
  const bringIn = async (name: string, text: string): Promise<void> => {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: 'Bring in a save' }).click(),
    ])
    await chooser.setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) })
  }
  await bringIn('copy.json', file)
  await expect(page.getByRole('alert')).toHaveText('Your save is here now.')
  await page.getByRole('button', { name: /^Save 2 Stars/ }).click()
  await screenIs(page, 'play')
  expect(await page.evaluate(() => window['__automata'].loaded)).toBe(newest)

  // A broken file, and a save from another game: one plain sentence, and the saves are as they were.
  await page.evaluate(() => {
    const a = window['__automata']
    a.send('pause')
    a.send('main-menu')
    a.send('ask-yes')
    a.send('continue')
  })
  const before = await page.locator('button.save').allTextContents()
  await bringIn('broken.json', '{"format": 1, "game": "test-ga')
  await expect(page.getByRole('alert')).toHaveText(
    "That file isn't a save this game can use. Your saves are as they were.",
  )
  await bringIn('other.json', file.replace('"game":"test-game"', '"game":"another-game"'))
  await expect(page.getByRole('alert')).toHaveText(
    "That file isn't a save this game can use. Your saves are as they were.",
  )
  expect(await page.locator('button.save').allTextContents()).toEqual(before)
})

test('on a device with no save yet, the menu brings in a save from a file, and Continue plays it', async ({
  page,
  game,
}) => {
  // On one device: play, pause, save into Save 1, and keep a copy as a file.
  await open(page, game)
  await send(page, 'skip')
  await choose(page, 'New game')
  await page.evaluate(() => window['__automata'].feed([{ down: [], sticks: { move: [1, 0.5] } }]))
  await ticks(page, 30)
  const saved = await page.evaluate(() => {
    window['__automata'].send('pause')
    return window['__automata'].hash()
  })
  await send(page, 'save')
  await screenIs(page, 'save')
  await send(page, 'save-slot-1')
  await send(page, 'back')
  await screenIs(page, 'pause')
  await send(page, 'main-menu')
  await screenIs(page, 'menu')
  await send(page, 'continue')
  await screenIs(page, 'saves')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save a copy to this device' }).click(),
  ])
  const file = readFileSync((await download.path()) ?? '', 'utf8')

  // A new device: nothing kept. The menu has no Continue, and says how to bring a save in.
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await reopened(page)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0)
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), choose(page, 'Bring in a save')])
  await chooser.setFiles({ name: 'copy.json', mimeType: 'application/json', buffer: Buffer.from(file) })
  await expect(page.getByRole('alert')).toHaveText('Your save is here now.')

  // Now there is a save: Continue shows in its place, and plays the game that was brought in.
  await expect(page.getByRole('button', { name: 'Bring in a save' })).toHaveCount(0)
  // By keys, the button that had the focus is gone: the screen's first button takes the focus, and shows it.
  if (!(await page.evaluate(() => 'ontouchstart' in window))) {
    await expect(page.locator('button:focus-visible')).toHaveAccessibleName('Continue')
  }
  await choose(page, 'Continue')
  await screenIs(page, 'saves')
  await page.getByRole('button', { name: /^Save 1 Stars/ }).click()
  await screenIs(page, 'play')
  expect(await page.evaluate(() => window['__automata'].loaded)).toBe(saved)
})

test('the autosave is written when the page is hidden in play, never once the game is won or lost', async ({
  page,
  game,
}) => {
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'new-game')
  const auto = (): Promise<number | null> =>
    page.evaluate(() => {
      const text = localStorage.getItem('automata:test-game:save:auto')
      return text ? (JSON.parse(text) as { tick: number }).tick : null
    })
  expect(await auto()).toBeNull()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await screenIs(page, 'pause')
  const first = await auto()
  expect(first).not.toBeNull()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
    document.dispatchEvent(new Event('visibilitychange'))
    window['__automata'].send('resume')
  })
  await ticks(page, 10)
  await send(page, 'lose')
  await screenIs(page, 'lose')
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await frames(page)
  expect(await auto()).toBe(first)
})

/** Serves the test game with two players: the second on W, A, S, D and F, and a chip marked for each. */
async function twoPlayers(page: Page): Promise<void> {
  await page.route('**/config/controls.json', async (route) => {
    const response = await route.fetch()
    const controls = (await response.json()) as { players: object[] }
    controls.players = [{}, { keys: { move: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], jump: ['KeyF'] } }]
    await route.fulfill({ response, json: controls })
  })
  await page.route('**/screens/hud.json', async (route) => {
    const response = await route.fetch()
    const hud = (await response.json()) as { items: object[] }
    for (const player of [0, 1])
      hud.items.push({
        type: 'text',
        shows: 'game.score',
        label: 'stars',
        where: 'bottom-left',
        player,
      })
    await route.fulfill({ response, json: hud })
  })
}

test('criterion 10: two players move with their own keys and have different marks', async ({ page, game }) => {
  await twoPlayers(page)
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  const start = await players(page)
  expect(start).toHaveLength(2)
  await page.keyboard.down('KeyD')
  await ticks(page, 10)
  await page.keyboard.up('KeyD')
  const moved = await players(page)
  expect(moved[1]?.x).toBeGreaterThan(start[1]?.x ?? 0)
  expect(moved[0]?.x).toBe(start[0]?.x)
  await page.keyboard.down('ArrowDown')
  await ticks(page, 10)
  await page.keyboard.up('ArrowDown')
  const after = await players(page)
  expect(after[0]?.y).toBeGreaterThan(moved[0]?.y ?? 0)
  expect(after[1]?.y).toBe(moved[1]?.y)

  // Each player's chip carries a shape and the words "Player n": never colour alone.
  const marks = await page
    .locator('.chip .mark')
    .evaluateAll((all) =>
      all.map((m) => ({ shape: m.querySelector('svg > *')?.tagName, words: m.textContent?.trim() })),
    )
  expect(marks).toEqual([
    { shape: 'circle', words: 'Player 1' },
    { shape: 'rect', words: 'Player 2' },
  ])
})

test('review focus 3: a pad that goes away pauses the game and says whose it was; keys take over at once', async ({
  page,
  game,
}) => {
  await padStandIn(page)
  await open(page, game)
  await padPress(page, 0)
  await screenIs(page, 'menu')
  await padPress(page, 0)
  await screenIs(page, 'play')
  await page.evaluate(() => {
    const pad = (window as unknown as Record<string, { connected: boolean }>)['__pad']
    if (pad) pad.connected = false
  })
  await screenIs(page, 'pause')
  await expect(page.getByRole('alert')).toContainText('Player 1')
  await expect(page.getByRole('alert')).toContainText('controller')
  await page.keyboard.press('Escape')
  await screenIs(page, 'play')
  const before = (await players(page))[0]?.x ?? 0
  await page.keyboard.down('ArrowRight')
  await ticks(page, 10)
  await page.keyboard.up('ArrowRight')
  expect((await players(page))[0]?.x).toBeGreaterThan(before)
  expect(await keptSettings(page)).toBeDefined()
})

test('the on-screen controls hide when keys are used, come back on a touch, and move by dragging', async ({
  page,
  game,
}) => {
  await open(page, game)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  const touch = await page.evaluate(() => 'ontouchstart' in window)
  if (touch) {
    await expect(page.locator('button.pad')).toHaveCount(2)
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('button.pad')).toHaveCount(0)
    await page.locator('canvas').tap()
    await expect(page.locator('button.pad')).toHaveCount(2)
  } else await expect(page.locator('button.pad')).toHaveCount(0)

  // Moving: drag the stick to the middle of the stage. Each control stays at least 44 by 44.
  await page.evaluate(() => {
    const a = window['__automata']
    for (const e of ['pause', 'settings', 'controls', 'move-controls']) a.send(e)
  })
  await screenIs(page, 'move-controls')
  const stick = page.locator('button.pad.stick')
  const box = await stick.boundingBox()
  const stage = page.viewportSize() ?? { width: 0, height: 0 }
  await page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2)
  await page.mouse.down()
  await page.mouse.move(stage.width / 2, stage.height / 2, { steps: 5 })
  await page.mouse.up()
  // Kept once saved, in px from the safe box's bottom corner (step 10c), within a grid step of the drop; back in the
  // editor for the sizes.
  const safe = await page.locator('.automata-shell .touch').evaluate((one) => one.getBoundingClientRect().toJSON())
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const [place] = (await keptSettings(page)).touch as { across: number; up: number }[]
  expect(Math.abs((place?.across ?? 0) - safe.width / 2)).toBeLessThanOrEqual(8)
  expect(Math.abs((place?.up ?? 0) - (safe.bottom - stage.height / 2))).toBeLessThanOrEqual(8)
  await send(page, 'move-controls')
  await screenIs(page, 'move-controls')
  for (let n = 0; n < 3; n += 1)
    // oxlint-disable-next-line no-await-in-loop -- down to the smallest size
    await page.getByRole('button', { name: 'Move: Smaller' }).click({ force: true })
  for (const part of await page.locator('button.pad').all()) {
    // oxlint-disable-next-line no-await-in-loop
    const size = await part.boundingBox()
    expect(size?.width).toBeGreaterThanOrEqual(44)
    expect(size?.height).toBeGreaterThanOrEqual(44)
  }
})

test('with keys, the controls screen starts on its first part, the Your keys heading, and the move panel on its first step', async ({
  page,
  game,
}) => {
  await open(page, game)
  test.skip(await page.evaluate(() => 'ontouchstart' in window), 'keys only')
  await page.keyboard.press('Space')
  await screenIs(page, 'menu')
  await choose(page, 'Settings')
  await choose(page, 'Controls')
  await screenIs(page, 'controls')
  // Step 8: the key rows are folded into "Your keys", so the screen starts on that heading; opened, its caps follow it.
  await expect(page.locator('.automata-shell [data-section="keys"]')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Jump: Space' })).toBeVisible()
  await choose(page, 'Move the on-screen buttons')
  await screenIs(page, 'move-controls')
  await expect(page.getByRole('button', { name: 'Move: Smaller' })).toBeFocused()
})
