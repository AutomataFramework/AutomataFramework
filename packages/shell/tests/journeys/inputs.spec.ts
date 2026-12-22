// The test game played with each of the four inputs, the way a person plays it: touch, a pad, keys, and the mouse
// with the Mac trackpad. Each one walks the square and makes it jump. Then Jump is remapped with the mouse, and the
// controls are put back.
import type { Page } from '@playwright/test'
import {
  expect,
  focusBy,
  frames,
  keptSettings,
  open,
  openSection,
  padHold,
  padStandIn,
  players,
  screenIs,
  test,
} from '../lib/fixture.ts'

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const ticks = (page: Page, n: number): Promise<void> =>
  page
    .evaluate(() => window['__automata'].state().tick)
    .then((from) => page.waitForFunction(([f, m]) => window['__automata'].state().tick >= f + m, [from, n] as const))
    .then(() => undefined)
const isTouch = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)

/** Opens the game and starts a new one, by the flow's own events, so each test is only about its input. */
async function play(page: Page, url: string): Promise<void> {
  await open(page, url)
  await send(page, 'skip')
  await send(page, 'new-game')
  await screenIs(page, 'play')
}

/** How far the square went right, and how many ticks it jumped, while `act` ran. */
async function whileDoing(page: Page, act: () => Promise<void>): Promise<{ right: number; jumped: number }> {
  const before = (await players(page))[0] ?? { x: 0, jumping: 0 }
  await act()
  const after = (await players(page))[0] ?? { x: 0, jumping: 0 }
  return { right: after.x - before.x, jumped: after.jumping - before.jumping }
}

/** The middle of the game's picture, in page pixels. */
async function middle(page: Page): Promise<{ x: number; y: number }> {
  const box = await page.locator('canvas').boundingBox()
  return { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 }
}

test('the test game plays by touch: the stick walks the square and the Jump button jumps', async ({
  page,
  game,
  browserName,
}) => {
  await play(page, game)
  test.skip(!(await isTouch(page)), 'this profile has no touch screen')
  await page.locator('canvas').tap()
  await expect(page.locator('button.pad.stick')).toBeVisible()
  const jumped = await whileDoing(page, async () => {
    await page.locator('button.pad.button').first().tap()
    await ticks(page, 2)
  })
  expect(jumped.jumped).toBeGreaterThan(0)

  // Only Chromium lets a test hold a finger down. WebKit exercises the tap above.
  test.skip(browserName !== 'chromium', 'a held finger needs Chromium')
  const walked = await whileDoing(page, async () => {
    const held = await holdStick(page, browserName)
    await ticks(page, 20)
    await held.lift()
  })
  expect(walked.right).toBeGreaterThan(20)
})

test('the test game plays by pad: the left stick walks the square and A jumps', async ({ page, game }) => {
  await padStandIn(page)
  await play(page, game)
  const hold = (axis: number, a: boolean): Promise<void> =>
    page.evaluate(
      ([x, down]) => {
        const pad = (window as unknown as Record<string, { axes: number[]; buttons: { pressed: boolean }[] }>)['__pad']
        if (!pad) return
        pad.axes[0] = x as number
        Object.assign(pad.buttons[0] ?? {}, { pressed: down, value: down ? 1 : 0 })
      },
      [axis, a] as const,
    )
  const done = await whileDoing(page, async () => {
    await hold(1, true)
    await ticks(page, 20)
    await hold(0, false)
    await frames(page)
  })
  expect(done.right).toBeGreaterThan(20)
  expect(done.jumped).toBeGreaterThan(5)
})

test('the test game plays by keys: the right arrow walks the square and Space jumps', async ({ page, game }) => {
  await play(page, game)
  test.skip(await isTouch(page), 'keys are walked on the computer')
  const done = await whileDoing(page, async () => {
    await page.keyboard.down('ArrowRight')
    await page.keyboard.down('Space')
    await ticks(page, 20)
    await page.keyboard.up('ArrowRight')
    await page.keyboard.up('Space')
  })
  expect(done.right).toBeGreaterThan(20)
  expect(done.jumped).toBeGreaterThan(5)
})

test('the test game plays by mouse and trackpad: a two-finger scroll walks, a right click or Control and a click jumps, and the page neither scrolls nor zooms', async ({
  page,
  game,
}) => {
  await play(page, game)
  test.skip(await isTouch(page), 'the mouse and trackpad are walked on the computer')
  const { x, y } = await middle(page)
  await page.mouse.move(x, y)

  const walked = await whileDoing(page, async () => {
    for (let n = 0; n < 12; n += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one scroll a frame, as a trackpad sends them
      await page.mouse.wheel(30, 0)
      // oxlint-disable-next-line no-await-in-loop
      await frames(page, 1)
    }
  })
  expect(walked.right).toBeGreaterThan(10)

  const right = await whileDoing(page, async () => {
    await page.mouse.down({ button: 'right' })
    await ticks(page, 10)
    await page.mouse.up({ button: 'right' })
  })
  expect(right.jumped).toBeGreaterThan(5)

  // A Mac's Control and a click.
  const control = await whileDoing(page, async () => {
    await page.keyboard.down('Control')
    await page.mouse.down()
    await ticks(page, 10)
    await page.mouse.up()
    await page.keyboard.up('Control')
  })
  expect(control.jumped).toBeGreaterThan(5)

  // A pinch is a scroll with Control: the game takes it, so the page does not zoom; nor does it scroll or open a menu.
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -40)
  await page.keyboard.up('Control')
  const kept = await page.evaluate(() => {
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    document.querySelector('canvas')?.dispatchEvent(menu)
    return { scale: window.visualViewport?.scale, top: window.scrollY, menu: menu.defaultPrevented }
  })
  expect(kept).toEqual({ scale: 1, top: 0, menu: true })
})

test('Jump remapped with the mouse to a middle click plays that way, and the controls go back, after a reload too', async ({
  page,
  game,
}) => {
  await open(page, game)
  test.skip(await isTouch(page), 'the mouse is walked on the computer')
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['skip', 'settings', 'controls']) await send(page, event)
  await screenIs(page, 'controls')
  await openSection(page, 'Your keys')
  // After the mouse is used on the screen, the key caps show clicks.
  await page
    .getByRole('button', { name: /^Jump: / })
    .first()
    .click()
  await expect(page.getByRole('button', { name: 'Jump: Press a key…' })).toBeVisible()
  await page.mouse.click(10, 10, { button: 'middle' })
  await expect(page.getByRole('button', { name: 'Jump: Middle click' })).toBeVisible()
  // The middle click went to Jump only: it pressed nothing on the screen.
  await screenIs(page, 'controls')

  await page.reload()
  await page.waitForFunction(() => window['__automata']?.ready === true)
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['skip', 'new-game']) await send(page, event)
  await screenIs(page, 'play')
  const { x, y } = await middle(page)
  await page.mouse.move(x, y)
  const middleClick = await whileDoing(page, async () => {
    await page.mouse.down({ button: 'middle' })
    await ticks(page, 10)
    await page.mouse.up({ button: 'middle' })
  })
  expect(middleClick.jumped).toBeGreaterThan(5)
  const rightClick = await whileDoing(page, async () => {
    await page.mouse.down({ button: 'right' })
    await ticks(page, 10)
    await page.mouse.up({ button: 'right' })
  })
  expect(rightClick.jumped).toBe(0)

  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['pause', 'settings', 'controls']) await send(page, event)
  await screenIs(page, 'controls')
  await openSection(page, 'Your keys')
  await page.getByRole('button', { name: 'Put the controls back' }).click()
  await expect(page.getByRole('button', { name: 'Jump: Right click' })).toBeVisible()
  const kept = (await keptSettings(page)).bindings as { mouse: Record<string, string[]> }[]
  expect(kept[0]?.mouse.jump).toEqual(['click:right'])
})

test("a game opened with the pad's A on the New game button starts with nothing pressed, and A jumps once it is pressed again", async ({
  page,
  game,
}) => {
  await padStandIn(page)
  await open(page, game)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await focusBy(page, 'pad', 'New game')
  // A goes down on "New game" and stays down for a moment, as a thumb does, while play begins.
  const held = await whileDoing(page, async () => {
    await padHold(page, 0, true)
    await screenIs(page, 'play')
    await ticks(page, 10)
    await padHold(page, 0, false)
    await ticks(page, 2)
  })
  expect(held.jumped).toBe(0)
  const again = await whileDoing(page, async () => {
    await padHold(page, 0, true)
    await ticks(page, 10)
    await padHold(page, 0, false)
  })
  expect(again.jumped).toBeGreaterThan(5)
})

test('a game opened with Enter on the New game button starts with nothing pressed, even with Jump on Enter, and Enter jumps once it is pressed again', async ({
  page,
  game,
}) => {
  const jumpOnEnter = {
    keys: { move: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], jump: ['Enter'] },
    pad: { move: ['stick:left', 'dpad'], jump: ['button:0'] },
    mouse: { move: ['scroll'], jump: ['click:right'] },
    tap: [],
  }
  await page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), {
    bindings: [jumpOnEnter],
  })
  await open(page, game)
  test.skip(await isTouch(page), 'keys are pressed on the computer')
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await focusBy(page, 'keys', 'New game')
  // Enter goes down on "New game" and stays down for a moment, as a finger does, while play begins.
  const held = await whileDoing(page, async () => {
    await page.keyboard.down('Enter')
    await screenIs(page, 'play')
    await ticks(page, 10)
    await page.keyboard.up('Enter')
    await ticks(page, 2)
  })
  expect(held.jumped).toBe(0)
  const again = await whileDoing(page, async () => {
    await page.keyboard.down('Enter')
    await ticks(page, 10)
    await page.keyboard.up('Enter')
  })
  expect(again.jumped).toBeGreaterThan(5)
})

test('Space held through a pause from the pause button keeps jumping after the resume, though the key repeats on the menu', async ({
  page,
  game,
}) => {
  await play(page, game)
  test.skip(await isTouch(page), 'keys are pressed on the computer')
  await page.keyboard.down('Space')
  await ticks(page, 2)
  // The pause button and the pad's Start both send this; a held key repeats its keydown on the menu.
  await send(page, 'pause')
  await screenIs(page, 'pause')
  await page.keyboard.down('Space')
  await page.keyboard.down('Space')
  await send(page, 'resume')
  await screenIs(page, 'play')
  const held = await whileDoing(page, () => ticks(page, 10))
  await page.keyboard.up('Space')
  expect(held.jumped).toBeGreaterThan(5)
})

test('Jump given the left arrow swaps with move: Space walks left, the right arrow still walks right, and the arrow goes back once Jump has another key', async ({
  page,
  game,
}) => {
  await open(page, game)
  test.skip(await isTouch(page), 'keys are walked on the computer')
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['skip', 'settings', 'controls']) await send(page, event)
  await screenIs(page, 'controls')
  await openSection(page, 'Your keys')
  await page.getByRole('button', { name: 'Jump: Space' }).click()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('button', { name: 'Jump: ←' })).toBeVisible()
  // The swap is shown: move now walks left on Space.
  const moveRow = page.locator('.item.bind').first()
  await expect(moveRow).toContainText('Left Space, right →, up ↑, down ↓')
  await page.evaluate(() => {
    const a = window['__automata']
    while (a.screen() !== 'menu' && a.screen() !== 'splash') a.send('back')
    a.send('skip')
    a.send('new-game')
  })
  await screenIs(page, 'play')
  const hold = (key: string): Promise<{ right: number; jumped: number }> =>
    whileDoing(page, async () => {
      await page.keyboard.down(key)
      await ticks(page, 20)
      await page.keyboard.up(key)
      await ticks(page, 2)
    })
  const right = await hold('ArrowRight')
  expect(right.right).toBeGreaterThan(20)
  const left = await hold('ArrowLeft')
  expect(left.jumped).toBeGreaterThan(5)
  expect(left.right).toBe(0)
  const space = await hold('Space')
  expect(space.right).toBeLessThan(-20)
  expect(space.jumped).toBe(0)

  // Jump moves on to J: the left arrow is nobody's, so it goes back to move.
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['pause', 'settings', 'controls']) await send(page, event)
  await screenIs(page, 'controls')
  await openSection(page, 'Your keys')
  await page.getByRole('button', { name: 'Jump: ←' }).click()
  await page.keyboard.press('KeyJ')
  await expect(page.getByRole('button', { name: 'Jump: J' })).toBeVisible()
  await expect(moveRow).toContainText('Arrows')
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['back', 'back', 'resume']) await send(page, event)
  await screenIs(page, 'play')
  expect((await hold('ArrowLeft')).right).toBeLessThan(-20)

  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['pause', 'settings', 'controls']) await send(page, event)
  await screenIs(page, 'controls')
  await openSection(page, 'Your keys')
  await page.getByRole('button', { name: 'Put the controls back' }).click()
  // A click put them back, so the key caps now show clicks: what is kept says the keys came back.
  await expect(page.getByRole('button', { name: 'Jump: Right click' })).toBeVisible()
  const kept = (await keptSettings(page)).bindings as { keys: Record<string, string[]> }[]
  expect(kept[0]?.keys).toEqual({ move: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], jump: ['Space'] })
})

test("after a swap, move's keys fit inside their row in Spanish at the biggest text", async ({ page, game }) => {
  const swapped = {
    keys: { move: ['Space', 'ArrowRight', 'ArrowUp', 'ArrowDown'], jump: ['ArrowLeft'] },
    pad: { move: ['stick:left', 'dpad'], jump: ['button:0'] },
    mouse: { move: ['scroll'], jump: ['click:right'] },
    tap: [],
  }
  await page.addInitScript((kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)), {
    language: 'es',
    languagePicked: true,
    textSize: 2,
    bindings: [swapped],
  })
  await open(page, game)
  // A key pressed tells a phone it has keys, so the key rows show there too.
  await page.keyboard.press('Shift')
  // oxlint-disable-next-line no-await-in-loop -- one screen after another
  for (const event of ['skip', 'settings', 'controls']) await send(page, event)
  await screenIs(page, 'controls')
  await openSection(page, 'Tus teclas')
  const moveRow = page.locator('.item.bind').first()
  await expect(moveRow).toContainText('Izquierda Space, derecha →, arriba ↑, abajo ↓')
  const fit = await moveRow.evaluate((row) => {
    const chip = row.querySelector('.key') as HTMLElement
    const outer = row.getBoundingClientRect()
    const inner = chip.getBoundingClientRect()
    return {
      inside: inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5,
      rowScrolls: row.scrollWidth > row.clientWidth,
      chipScrolls: chip.scrollWidth > chip.clientWidth,
      pageScrolls: document.documentElement.scrollWidth > window.innerWidth,
    }
  })
  expect(fit).toEqual({ inside: true, rowScrolls: false, chipScrolls: false, pageScrolls: false })
})

/**
 * Holds one point down the way this browser lets a test: a real finger where Chromium's touch driver is there, else a
 * mouse button (the on-screen controls and the picture take any pointer), so WebKit, Safari's engine, runs it too.
 * `lift` ends it as a person would; `cancel` ends it as the browser does when it takes the finger for a gesture.
 */
async function holdAt(page: Page, browserName: string, at: { x: number; y: number }, start = at) {
  if (browserName === 'chromium') {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    if (start !== at) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at] })
    return {
      // `drift` moves the finger that far left first, as a thumb on a stick does: a lift that never moved is a tap.
      lift: async (drift = 0) => {
        if (drift > 0)
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...at, x: at.x - drift }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      },
      cancel: () =>
        cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }).then(() => undefined),
    }
  }
  await page.mouse.move(start.x, start.y)
  // The cancel names the pointer that went down, as a browser's does: only that one lets the picture go (4-h2).
  await page.evaluate(() =>
    window.addEventListener('pointerdown', (e) => void Object.assign(window, { heldPointer: e.pointerId }), {
      capture: true,
      once: true,
    }),
  )
  await page.mouse.down()
  if (start !== at) await page.mouse.move(at.x, at.y)
  return {
    lift: async (drift = 0) => {
      if (drift > 0) await page.mouse.move(at.x - drift, at.y)
      await page.mouse.up()
    },
    cancel: () =>
      page.evaluate(() => {
        const pointerId = (window as { heldPointer?: number }).heldPointer ?? 1
        window.dispatchEvent(new PointerEvent('pointercancel', { pointerId }))
      }),
  }
}

async function holdStick(page: Page, browserName: string) {
  const stick = await page.locator('button.pad.stick').boundingBox()
  if (!stick) throw new Error('Missing stick')
  // A floating stick starts at rest under the thumb, even when pressed near its edge.
  const centre = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 }
  return holdAt(page, browserName, { ...centre, x: stick.x + stick.width * 0.95 }, centre)
}

/**
 * Holds the right edge of the touch stick and lets go while the screen named `between` is up, then goes back to play
 * by `back`: what was held before must not keep walking the square.
 */
async function letGoOnAScreen(
  page: Page,
  game: string,
  browserName: string,
  between: 'lose' | 'pause',
  back: 'retry' | 'resume',
) {
  await play(page, game)
  test.skip(!(await isTouch(page)), 'this profile has no touch screen')
  await page.locator('canvas').tap()
  let held: Awaited<ReturnType<typeof holdAt>> | undefined
  const walked = await whileDoing(page, async () => {
    held = await holdStick(page, browserName)
    await ticks(page, 10)
  })
  // The stick walks the square, so the test knows it was held.
  expect(walked.right).toBeGreaterThan(5)
  await send(page, between)
  await screenIs(page, between)
  // The thumb drifts before it lets go; in Chromium's emulated touch a lift that never moved is a tap, which would
  // press whatever pause button is under it now (the pause card grew with Save and Load).
  await held?.lift(30)
  await send(page, back)
  await screenIs(page, 'play')
  return whileDoing(page, () => ticks(page, 20))
}

test('a finger on the touch stick when the game is lost, let go on that screen, does not keep walking after Try again', async ({
  page,
  game,
  browserName,
}) => {
  const after = await letGoOnAScreen(page, game, browserName, 'lose', 'retry')
  expect(after.right).toBe(0)
})

test('a finger on the touch stick when the game is paused, let go on the pause menu, does not keep walking after Resume', async ({
  page,
  game,
  browserName,
}) => {
  const after = await letGoOnAScreen(page, game, browserName, 'pause', 'resume')
  expect(after.right).toBe(0)
})

/** Holds the far right of the game's picture, level with its middle, so the square walks there, and checks it does. */
async function holdThePicture(page: Page, game: string, browserName: string) {
  await play(page, game)
  test.skip(!(await isTouch(page)), 'this profile has no touch screen')
  const box = await page.locator('canvas').boundingBox()
  const at = { x: (box?.x ?? 0) + (box?.width ?? 0) * 0.95, y: (await middle(page)).y }
  let held: Awaited<ReturnType<typeof holdAt>> | undefined
  const walked = await whileDoing(page, async () => {
    held = await holdAt(page, browserName, at)
    await ticks(page, 5)
  })
  expect(walked.right).toBeGreaterThan(0)
  return held
}

test('a finger on the game that the browser takes back (a cancel, not a lift) stops walking the square', async ({
  page,
  game,
  browserName,
}) => {
  const held = await holdThePicture(page, game, browserName)
  await held?.cancel()
  await ticks(page, 1)
  const after = await whileDoing(page, () => ticks(page, 10))
  expect(after.right).toBe(0)
})

test('a finger on the game when the page loses focus stops walking the square', async ({ page, game, browserName }) => {
  await holdThePicture(page, game, browserName)
  await page.evaluate(() => void window.dispatchEvent(new Event('blur')))
  await ticks(page, 1)
  const after = await whileDoing(page, () => ticks(page, 10))
  expect(after.right).toBe(0)
})
