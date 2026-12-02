// Criteria 1, 2 and 4: the blockout walked through its three camera areas by touch, by a pad, by keys and a mouse,
// and by a Mac trackpad's own wheel events, reading the camera's mode and the player from `window.__automata`.
import type { Page } from '@playwright/test'
import {
  canvasBox,
  expect,
  modeIs,
  open,
  padAxes,
  padStandIn,
  playerPixels,
  test,
  ticks,
  view,
  where,
  yaw,
  zoom,
} from '../lib/fixture.ts'

type Push = (x: number, y: number) => Promise<void>

/** A picture of each area for the Screens page. */
async function picture(page: Page, name: string): Promise<void> {
  await test.info().attach(`${test.info().project.name}-${name}.png`, {
    body: await page.locator('canvas').first().screenshot(),
    contentType: 'image/png',
  })
}

/**
 * Walks east (along x) until the camera is in `mode`, pushing the way `push` does. Up on the stick walks away from
 * the camera, so the push that walks east comes from the camera's turn: `(-sin yaw, -cos yaw)`.
 */
async function walkEast(page: Page, push: Push, mode: string): Promise<void> {
  for (let tries = 0; tries < 60; tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one push at a time, looking after each
    if ((await view(page))?.mode === mode) return push(0, 0)
    // oxlint-disable-next-line no-await-in-loop
    const turn = await yaw(page)
    // oxlint-disable-next-line no-await-in-loop
    await push(-Math.sin(turn), -Math.cos(turn))
    // oxlint-disable-next-line no-await-in-loop
    await ticks(page, 20)
  }
  await push(0, 0)
  await modeIs(page, mode, 1000)
}

/** The on-screen stick, held by a finger at `(x, y)` of its reach; `(0, 0)` lets go. */
function touchStick(page: Page): Push {
  let held = false
  return async (x, y) => {
    // Letting go needs no stick: a cutscene hides the touch controls while it plays.
    if (x === 0 && y === 0) {
      if (held) await page.mouse.up()
      held = false
      return
    }
    const stick = await page.locator('button.pad.stick').boundingBox()
    if (!stick) {
      // The cutscene can start between walkEast's look at the camera and this push; it hides the stick, and walkEast
      // then sees the cutscene's camera. Only a stick missing with no cutscene playing is a failure.
      const playing = await page.evaluate(
        () => ((window as unknown as BlockoutWindow)['__automata'].state().cutscene ?? null) !== null,
      )
      if (!playing) throw new Error('There is no on-screen stick.')
      if (held) await page.mouse.up()
      held = false
      return
    }
    const [middleX, middleY, reach] = [stick.x + stick.width / 2, stick.y + stick.height / 2, stick.width / 2]
    if (!held) {
      await page.mouse.move(middleX, middleY)
      await page.mouse.down()
      held = true
    }
    await page.mouse.move(middleX + x * reach, middleY + y * reach, { steps: 2 })
  }
}

/** A finger dragged across the right half of the canvas, as a touch screen sends it. */
async function touchDrag(page: Page, dx: number): Promise<void> {
  const box = await canvasBox(page)
  await page.evaluate(
    ([x, y, d]) => {
      const canvas = document.querySelector('canvas')
      const send = (type: string, at: number): void =>
        void canvas?.dispatchEvent(
          new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: at, clientY: y, bubbles: true }),
        )
      send('pointerdown', x)
      for (let n = 1; n <= 10; n += 1) send('pointermove', x + (d * n) / 10)
      send('pointerup', x + d)
    },
    [box.x + box.width * 0.75, box.y + box.height / 2, dx] as const,
  )
  await ticks(page, 4)
}

/** Shows the on-screen controls the way a touch does on a computer with a touch screen. */
const showTouch = (page: Page): Promise<boolean> =>
  page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })))

test('by touch: the stick walks through all three areas, the camera cuts at each border, a drag on the right turns it', async ({
  page,
  game,
}) => {
  await open(page, game)
  await showTouch(page)
  await expect(page.locator('button.pad.stick')).toBeVisible()
  const push = touchStick(page)
  await modeIs(page, 'shoulder')
  await picture(page, 'shoulder')
  const before = await yaw(page)
  await touchDrag(page, 60)
  expect(await yaw(page)).not.toBeCloseTo(before, 3)
  await walkEast(page, push, 'orbit')
  expect((await where(page))[0]).toBeGreaterThan(10)
  await picture(page, 'orbit')
  const orbitYaw = await yaw(page)
  await touchDrag(page, -60)
  expect(await yaw(page)).not.toBeCloseTo(orbitYaw, 3)
  // The gate's cutscene plays at the border; the Skip button ends it.
  await walkEast(page, push, 'cutscene')
  await page.locator('.automata-shell button.skip').click()
  await modeIs(page, 'fixed')
  await picture(page, 'fixed')
  const fixedYaw = await yaw(page)
  await touchDrag(page, 60)
  expect(await yaw(page)).toBeCloseTo(fixedYaw, 6)
  expect((await where(page))[0]).toBeGreaterThan(30)
})

test('by a pad: the left stick walks, the right stick turns the camera', async ({ page, game }) => {
  await padStandIn(page)
  await open(page, game)
  await modeIs(page, 'shoulder')
  await padAxes(page, [0, 0, 1, 0])
  await ticks(page, 10)
  await padAxes(page, [0, 0, 0, 0])
  expect(await yaw(page)).toBeGreaterThan(0.1)
  await walkEast(page, (x, y) => padAxes(page, [x, y, 0, 0]), 'orbit')
  expect((await where(page))[0]).toBeGreaterThan(10)
})

test('by keys and a mouse: WASD walks, a mouse drag turns the camera, the wheel zooms', async ({ page, game }) => {
  await open(page, game)
  test.skip(await page.evaluate(() => 'ontouchstart' in window), 'a touch screen has no mouse wheel')
  await modeIs(page, 'shoulder')
  const box = await canvasBox(page)
  const before = await yaw(page)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 4 })
  await page.mouse.up()
  await ticks(page, 4)
  expect(await yaw(page)).not.toBeCloseTo(before, 3)
  const near = await zoom(page)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  for (let n = 0; n < 5; n += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one notch at a time
    await page.mouse.wheel(0, 100)
    // oxlint-disable-next-line no-await-in-loop
    await ticks(page, 2)
  }
  expect(await zoom(page)).toBeGreaterThan(near)
  // The turn was small, so W still walks east, into the orbit area.
  await page.keyboard.down('KeyW')
  await modeIs(page, 'orbit')
  await page.keyboard.up('KeyW')
})

test('by a Mac trackpad: a two-finger drag (a wheel with no Ctrl) turns, a pinch (a wheel with Ctrl) zooms', async ({
  page,
  game,
}) => {
  await open(page, game)
  await modeIs(page, 'shoulder')
  const send = (deltaX: number, deltaY: number, ctrlKey: boolean) =>
    page.evaluate(
      ([x, y, ctrl]) => {
        const canvas = document.querySelector('canvas')
        for (let n = 0; n < 8; n += 1)
          canvas?.dispatchEvent(
            new WheelEvent('wheel', {
              deltaX: x,
              deltaY: y,
              ctrlKey: ctrl,
              deltaMode: 0,
              bubbles: true,
              cancelable: true,
            }),
          )
      },
      [deltaX, deltaY, ctrlKey] as const,
    )
  const before = await yaw(page)
  await send(-4.5, 0, false)
  await ticks(page, 4)
  expect(await yaw(page)).toBeLessThan(before)
  const near = await zoom(page)
  await send(0, 3.5, true)
  await ticks(page, 4)
  expect(await zoom(page)).toBeGreaterThan(near)
  expect(await page.evaluate(() => [window.scrollX, window.scrollY, visualViewport?.scale ?? 1])).toEqual([0, 0, 1])
})

/** The stick push that walks the way `[x, z]` on the ground, from the camera's turn (up walks away from it). */
const pushFor = (turn: number, x: number, z: number): [number, number] => [
  -x * Math.sin(turn) + z * Math.cos(turn),
  -(x * Math.cos(turn) + z * Math.sin(turn)),
]

/** Walks with the pad's left stick until `done` says the player is there. */
async function padWalk(page: Page, x: number, z: number, done: (at: number[]) => boolean): Promise<void> {
  // oxlint-disable-next-line no-await-in-loop -- one push at a time, looking after each
  for (let tries = 0; tries < 60 && !done(await where(page)); tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one push at a time, looking after each
    const [sx, sy] = pushFor(await yaw(page), x, z)
    // oxlint-disable-next-line no-await-in-loop
    await padAxes(page, [sx, sy, 0, 0])
    // oxlint-disable-next-line no-await-in-loop
    await ticks(page, 5)
  }
  await padAxes(page, [0, 0, 0, 0])
  if (!done(await where(page))) throw new Error(`The walk did not get there: the player is at ${await where(page)}.`)
}

test('orbit: with a wall between the camera and the player, the wall cuts away and the player shows', async ({
  page,
  game,
}) => {
  await padStandIn(page)
  await open(page, game)
  await walkEast(page, (x, y) => padAxes(page, [x, y, 0, 0]), 'orbit')
  // South of the yard wall (z -4), then the camera turned to look south across it and tilted low.
  await padWalk(page, 1, 0, (at) => (at[0] ?? 0) >= 20)
  await padWalk(page, 0, -1, (at) => (at[2] ?? 0) <= -6.5)
  const facingSouth = -Math.PI / 2
  // oxlint-disable-next-line no-await-in-loop -- one push at a time, looking after each
  for (let tries = 0; tries < 120 && Math.abs((await yaw(page)) - facingSouth) > 0.08; tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one push at a time, looking after each
    await padAxes(page, [0, 0, (await yaw(page)) > facingSouth ? -0.4 : 0.4, -1])
    // oxlint-disable-next-line no-await-in-loop
    await ticks(page, 2)
  }
  await padAxes(page, [0, 0, 0, -1])
  await ticks(page, 40)
  await padAxes(page, [0, 0, 0, 0])
  await ticks(page, 4)
  await picture(page, 'orbit-cut-away')
  expect((await view(page))?.cut).toContain('yard-wall')
  expect(await playerPixels(page)).toBeGreaterThan(30)
})

test('over the shoulder: backing into the wall pulls the camera in to near, and the player stays in the picture', async ({
  page,
  game,
}) => {
  await padStandIn(page)
  await open(page, game)
  await modeIs(page, 'shoulder')
  const tiers = new Set<string>()
  // West, toward the back wall, with the camera still facing east: the player backs into the wall.
  // oxlint-disable-next-line no-await-in-loop -- one push at a time, looking after each
  for (let tries = 0; tries < 80 && (await where(page))[0] > -8.6; tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one push at a time, looking after each
    await padAxes(page, [0, 1, 0, 0])
    // oxlint-disable-next-line no-await-in-loop
    await ticks(page, 5)
    // oxlint-disable-next-line no-await-in-loop
    tiers.add((await view(page))?.tier ?? '')
  }
  await padAxes(page, [0, 0, 0, 0])
  await ticks(page, 4)
  expect([...tiers]).toEqual(['far', 'middle', 'near'])
  expect((await view(page))?.tier).toBe('near')
  expect(await playerPixels(page)).toBeGreaterThan(30)
  await picture(page, 'shoulder-near')
})

test('a mouse let go off the game stops turning the camera (review I4)', async ({ page, game }) => {
  await page.setViewportSize({ width: 1000, height: 900 })
  await open(page, game)
  test.skip(await page.evaluate(() => 'ontouchstart' in window), 'a touch screen has no mouse')
  await modeIs(page, 'shoulder')
  const box = await canvasBox(page)
  expect(box.y + box.height).toBeLessThan(880)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  // Let go below the game, off the canvas.
  await page.mouse.move(box.x + box.width / 2, 890, { steps: 4 })
  await page.mouse.up()
  await ticks(page, 5)
  const before = await yaw(page)
  // No button held: moving over the game must not turn it.
  await page.mouse.move(box.x + 50, box.y + box.height / 2, { steps: 10 })
  await page.mouse.move(box.x + box.width - 50, box.y + box.height / 2, { steps: 10 })
  await ticks(page, 5)
  expect(await yaw(page)).toBeCloseTo(before, 5)
})
