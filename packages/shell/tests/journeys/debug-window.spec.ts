// The `?debug` window (step 8, criteria 21 and 22): folded to a slim bar clear of the HUD's chip, the pause button and
// the on-screen controls; opened and folded by a tap; dragged anywhere and held inside the page; its buttons above its
// lines so none moves; its Speed line. Runs on the small phone and the computer (WebKit is in the owner's walk).
import type { Page } from '@playwright/test'
import { expect, frames, open, screenIs, test } from '../lib/fixture.ts'

type Box = { x: number; y: number; width: number; height: number }
type At = { x: number; y: number; left: number; right: number }

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const tick = (page: Page): Promise<number> => page.evaluate(() => window['__automata'].state().tick)
const at = (page: Page, label: string): Promise<At | undefined> =>
  page.evaluate((name) => window['__automata'].debug?.at(name) as At | undefined, label)
const bar = (page: Page) => page.locator('.automata-debug > button')
const canvas = (page: Page) => page.locator('.automata-debug canvas')
const boxOf = async (page: Page, selector: string): Promise<Box> => {
  const box = await page.locator(selector).first().boundingBox()
  if (!box) throw new Error(`${selector} is not on the page`)
  return box
}
const meet = (one: Box, other: Box): boolean =>
  one.x < other.x + other.width &&
  other.x < one.x + one.width &&
  one.y < other.y + other.height &&
  other.y < one.y + one.height
const inside = (one: Box, page: { width: number; height: number }): boolean =>
  one.x >= 0 && one.y >= 0 && one.x + one.width <= page.width + 0.5 && one.y + one.height <= page.height + 0.5

/** Opens the test game with `?debug`, past the splash, with the window's lines read once. */
async function withDebug(page: Page, game: string): Promise<void> {
  await open(page, game, '?debug')
  await page.waitForFunction(() => (window['__automata'].debug?.lines().length ?? 0) > 0)
  await send(page, 'skip')
  await screenIs(page, 'menu')
}

/** Opens the folded window with a tap (a click on the computer) and waits until its buttons are drawn. */
async function unfold(page: Page): Promise<void> {
  await bar(page).click()
  await page.waitForFunction(() => window['__automata'].debug?.at('Step one tick') !== undefined)
}

/** Drags the bar from its middle by (dx, dy): with a finger where the profile has touch, else with the mouse. */
async function drag(page: Page, dx: number, dy: number, touch: boolean): Promise<void> {
  const from = await boxOf(page, '.automata-debug > button')
  const [x, y] = [from.x + from.width / 2, from.y + from.height / 2]
  if (!touch) {
    await page.mouse.move(x, y)
    await page.mouse.down()
    // oxlint-disable-next-line no-await-in-loop -- a drag is one move after another
    for (let step = 1; step <= 10; step += 1) await page.mouse.move(x + (dx * step) / 10, y + (dy * step) / 10)
    await page.mouse.up()
    return
  }
  const cdp = await page.context().newCDPSession(page)
  const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', px: number, py: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py }] })
  await finger('touchStart', x, y)
  // oxlint-disable-next-line no-await-in-loop -- a drag is one move after another
  for (let step = 1; step <= 10; step += 1) await finger('touchMove', x + (dx * step) / 10, y + (dy * step) / 10)
  await finger('touchEnd', x + dx, y + dy)
}

for (const size of [
  { name: 'its own size', viewport: undefined },
  { name: "the example's 212 px box", viewport: { width: 640, height: 212 } },
])
  test(`21: folded in ${size.name}, the bar is clear of the chip, the pause button and the controls`, async ({
    page,
    game,
  }, info) => {
    if (size.viewport) await page.setViewportSize(size.viewport)
    await withDebug(page, game)
    await send(page, 'new-game')
    await screenIs(page, 'play')
    await expect(bar(page)).toHaveText('▶ Debug')
    await expect(canvas(page)).toBeHidden()
    // The controls settle into place as play starts (their box takes its size), and the bar follows the page from one
    // frame to the next (`frame.ts`), so it is looked at until it is clear; a bar that stays on something fails.
    const clashes = async (): Promise<string[]> => {
      const folded = await boxOf(page, '.automata-debug')
      const pads = await Promise.all(
        (await page.locator('.automata-shell .touch .pad').all()).map((pad) => pad.boundingBox()),
      )
      const others = [
        await boxOf(page, '.automata-shell .hud .slot.top-left .chip'),
        await boxOf(page, '.automata-shell .pausebtn'),
        ...pads.filter((pad): pad is Box => pad !== null),
      ]
      return others
        .filter((other) => meet(folded, other))
        .map((other) => `${JSON.stringify(folded)} meets ${JSON.stringify(other)}`)
    }
    await expect.poll(clashes).toEqual([])
    const folded = await boxOf(page, '.automata-debug')
    const touch = info.project.name === 'small-phone'
    if (touch) expect(folded.height).toBeGreaterThanOrEqual(44)
    await info.attach(`folded ${size.name}`, { body: await page.screenshot(), contentType: 'image/png' })
    // The chip can be read (the bar is clear of it, above) and the pause button pressed.
    await expect(page.locator('.automata-shell .hud .slot.top-left .chip')).toBeVisible()
    await page.locator('.automata-shell .pausebtn').click()
    await screenIs(page, 'pause')
  })

test('21: a tap opens it with its lines, a drag to the far corner keeps it whole on the page, a tap folds it', async ({
  page,
  game,
}, info) => {
  await withDebug(page, game)
  await unfold(page)
  await expect(bar(page)).toHaveText('▼ Debug')
  await expect(canvas(page)).toBeVisible()
  const lines = await page.evaluate(() => window['__automata'].debug?.lines() ?? [])
  expect(lines.slice(0, 2).map((line) => line.split(' ')[0])).toEqual(['fps', 'tick'])
  const viewport = page.viewportSize() ?? { width: 0, height: 0 }
  // Past the far corner and let go outside the page: it stops whole inside it.
  await drag(page, viewport.width, viewport.height, info.project.name === 'small-phone')
  const dragged = await boxOf(page, '.automata-debug')
  expect(inside(dragged, viewport), `${JSON.stringify(dragged)} in ${JSON.stringify(viewport)}`).toBe(true)
  expect(dragged.x + dragged.width).toBeGreaterThan(viewport.width - 2)
  expect(dragged.y + dragged.height).toBeGreaterThan(viewport.height - 2)
  // A drag is not a tap: it is still open.
  await expect(canvas(page)).toBeVisible()
  await info.attach('open and dragged', { body: await page.screenshot(), contentType: 'image/png' })
  await bar(page).click()
  await expect(bar(page)).toHaveText('▶ Debug')
  await expect(canvas(page)).toBeHidden()
  const folded = await boxOf(page, '.automata-debug')
  expect(folded.height).toBeLessThanOrEqual(44)
  expect(inside(folded, viewport)).toBe(true)
  // Folded, no button of the window can be pressed: the window forgets its buttons at its next frame, so it is read
  // until then (a window that keeps a button after folding still fails).
  await expect.poll(() => at(page, 'Hold still')).toBeUndefined()
})

test('22 (DBG-b): Hold still, Step one tick and the game’s buttons are where they were on the menu, 1 s into play', async ({
  page,
  game,
}) => {
  await withDebug(page, game)
  // A button's place is given only once the window has laid its buttons out: not in the first frame after it opens
  // (their widths are not known yet), and by the third.
  const [first, third] = await page.evaluate(
    () =>
      new Promise<[boolean, boolean]>((done) => {
        document.querySelector<HTMLButtonElement>('.automata-debug > button')?.click()
        requestAnimationFrame(() => {
          const one = window['__automata'].debug?.at('Hold still') !== undefined
          requestAnimationFrame(() =>
            requestAnimationFrame(() => done([one, window['__automata'].debug?.at('Hold still') !== undefined])),
          )
        })
      }),
  )
  expect([first, third]).toEqual([false, true])
  await page.waitForFunction(() => window['__automata'].debug?.lines().includes('screen menu'))
  const labels = ['Hold still', 'Step one tick', 'Speed', 'Normal', 'new-game', 'pause']
  const before = await Promise.all(labels.map((label) => at(page, label)))
  expect(before.every((one) => one !== undefined)).toBe(true)
  await send(page, 'new-game')
  await screenIs(page, 'play')
  // Play's first ticks add the update and late times under the buttons.
  await page.waitForFunction(() => window['__automata'].debug?.lines().some((line) => line.startsWith('time late')))
  await page.waitForTimeout(1000)
  expect(await Promise.all(labels.map((label) => at(page, label)))).toEqual(before)
})

const press = async (page: Page, x: number, y: number): Promise<void> => {
  await page.mouse.move(x, y)
  await frames(page, 2)
  await page.mouse.down()
  await frames(page, 2)
  await page.mouse.up()
  await frames(page, 2)
}

test('Rules shows the gate opening once during play', async ({ page, game }) => {
  await open(page, game, '?debug&rules')
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await unfold(page)
  const tab = await at(page, 'Rules')
  if (!tab) throw new Error('The Rules tab is missing.')
  await press(page, tab.x, tab.y)
  await expect.poll(() => at(page, 'Hold still')).toBeUndefined()
  const rows = () => page.evaluate(() => window['__automata'].debug?.rules())
  expect(await rows()).toEqual([])
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await expect.poll(() => tick(page)).toBeGreaterThan(2)
  await expect.poll(rows).toEqual(['tick 0  open-gate  (use)'])
})

/** Ticks a second over `ms`, both read inside the page, so no round trip to the test runner adds to the time. */
const ticksPerSecond = (page: Page, ms: number): Promise<number> =>
  page.evaluate(
    (wait) =>
      new Promise<number>((done) => {
        const [from, time] = [window['__automata'].state().tick, performance.now()]
        setTimeout(() => done(((window['__automata'].state().tick - from) * 1000) / (performance.now() - time)), wait)
      }),
    ms,
  )
const firstLine = async (page: Page): Promise<string> =>
  (await page.evaluate(() => window['__automata'].debug?.lines() ?? []))[0] ?? ''

/** Sets the debug window's Speed on the menu by a press on its slider at `percent` (logarithmic, 1% to 1000%). */
async function setSpeedOnMenu(page: Page, percent: number): Promise<void> {
  const slider = await at(page, 'Speed')
  if (!slider) throw new Error('no Speed line')
  // Dear ImGui's slider handle is 12 px wide inside 2 px of padding; a press past the track's end inside the frame
  // holds it at 1000%.
  const [low, high] = [slider.left + 8, slider.right - 8]
  const x = percent >= 1000 ? slider.right - 3 : low + (Math.log(percent) / Math.log(1000)) * (high - low)
  await press(page, x, slider.y)
}

test('22: the Speed line, set on the menu, runs the round at 25% and puts it back with Normal', async ({
  page,
  game,
}) => {
  await withDebug(page, game)
  await unfold(page)
  await setSpeedOnMenu(page, 25)
  const line = await firstLine(page)
  expect(line).toMatch(/^speed 2[2-8]%$/)
  // The slider lands anywhere from 22% to 28%, so the rate wanted is the speed the line shows, not 25% of 60.
  const wanted = (60 * Number(line.replace(/\D/g, ''))) / 100
  await send(page, 'new-game')
  await screenIs(page, 'play')
  // Read over 2 s, where one tick more or less is still inside the band.
  expect(Math.abs((await ticksPerSecond(page, 2000)) - wanted)).toBeLessThanOrEqual(3)
  await press(page, (await at(page, 'Normal'))?.x ?? 0, (await at(page, 'Normal'))?.y ?? 0)
  expect(await firstLine(page)).toMatch(/^fps /)
  expect(Math.abs((await ticksPerSecond(page, 1000)) - 60)).toBeLessThanOrEqual(12)
})

// Step 8 walk, FAIL 2: a finger acted where the finger before it had been (25% did nothing; Normal then set 1000%).
test('22: by finger, one tap on Speed at 25% sets it, and one tap on Normal puts it back', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'small-phone', 'a finger, on the small phone')
  await withDebug(page, game)
  await unfold(page)
  const cdp = await page.context().newCDPSession(page)
  const tap = async (spot: At | undefined, x = spot?.x ?? 0): Promise<void> => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: spot?.y ?? 0 }] })
    await frames(page, 2)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await frames(page, 3)
  }
  const slider = await at(page, 'Speed')
  if (!slider) throw new Error('no Speed line')
  const [low, high] = [slider.left + 8, slider.right - 8]
  await tap(slider, low + (Math.log(25) / Math.log(1000)) * (high - low))
  expect(await firstLine(page)).toMatch(/^speed 2[2-8]%$/)
  await tap(await at(page, 'Normal'))
  expect(await firstLine(page)).toMatch(/^fps /)
  expect(await page.evaluate(() => window['__automata'].debug?.lines().join('\n'))).not.toMatch(/speed \d+%/)
})

test('22: the Speed line, set to 10 times on the menu, runs 180 ticks in the round’s first 0.3 s', async ({
  page,
  game,
}) => {
  await withDebug(page, game)
  await unfold(page)
  await setSpeedOnMenu(page, 1000)
  expect(await firstLine(page)).toBe('speed 1000%')
  // The test game's round is 360 ticks, so 2 s at 10 times would end it: 600 a second, read over the round's first
  // 0.3 s (180 ticks). A slow phone draws fewer frames and the loop counts a late one as 100 ms at most, so the ticks
  // are weighed against the frames that came, each at 10 times its time (up to 100 ms) at 60 ticks a second. The watch
  // stops before a frame could reach the round's end at tick 360, where the ticks stop.
  await send(page, 'new-game')
  await screenIs(page, 'play')
  const { ticks, owed } = await page.evaluate(
    () =>
      new Promise<{ ticks: number; owed: number }>((done) => {
        // oxlint-disable-next-line consistent-function-scoping -- it runs inside the page, so it is written inside it
        const tickNow = (): number => window['__automata'].state().tick
        let [from, first, last, counted] = [tickNow(), -1, 0, 0]
        const look = (time: number): void => {
          // The watch starts on the first frame the loop has stepped in: play may show a frame before its loop runs.
          if (first < 0) {
            if (tickNow() !== from) [from, first] = [tickNow(), time]
          } else counted += (Math.min(100, time - last) * 10 * 60) / 1000
          last = time
          if (first < 0 || (time - first < 300 && tickNow() < 360 - 60)) requestAnimationFrame(look)
          else done({ ticks: tickNow() - from, owed: counted })
        }
        requestAnimationFrame(look)
      }),
  )
  expect(owed).toBeGreaterThan(30)
  expect(Math.abs(ticks - owed)).toBeLessThanOrEqual(2)
})

test('a slow network: with the debug library’s request failed, the game still starts and plays', async ({
  page,
  game,
}) => {
  await page.route(/imgui|loader/i, (route) => route.abort())
  await open(page, game, '?debug')
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  const first = await tick(page)
  await frames(page, 20)
  expect(await tick(page)).toBeGreaterThan(first)
  expect(await page.evaluate(() => window['__automata'].debug)).toBeNull()
})
