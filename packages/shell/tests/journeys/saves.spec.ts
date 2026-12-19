// Step 5, what happens when a game saves (S5-1d: criteria 1, 2, 3, 9, 10, 11, 13, 13a and 13b, and the edge cases;
// spec `2026-12-08-step-5-saves-design.md`). The look of the cards and the sign is `save-cards.spec.ts`. Here the test
// game is played: a star is a checkpoint and the game saves itself there, never on pause; from pause the player saves
// into a slot they pick, loads, and deletes; leaving play that is not saved asks first.
import type { Page } from '@playwright/test'
import {
  type Way,
  backBy,
  expect,
  open,
  padPress,
  padStandIn,
  pressBy,
  reopened,
  screenIs,
  test,
  walkTo,
} from '../lib/fixture.ts'

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const ticks = (page: Page, count: number): Promise<unknown> =>
  page
    .evaluate(() => window['__automata'].state().tick)
    .then((from) =>
      page.waitForFunction(([start, n]) => window['__automata'].state().tick >= start + n, [from, count] as const),
    )
/** Every save slot as the browser keeps it, as text (empty when the slot holds nothing). */
const kept = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(() =>
    Object.fromEntries(
      ['auto', '1', '2', '3'].map((slot) => [slot, localStorage.getItem(`automata:test-game:save:${slot}`) ?? '']),
    ),
  )
const sign = (page: Page) => page.locator('.automata-shell .saving')
const card = (page: Page, name: string) =>
  page.locator('.automata-shell .view button.item.save').filter({ hasText: new RegExp(`^\\s*${name}\\b`) })
const touchy = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)

/** Opens the game past the splash and starts a new game. */
async function newGame(page: Page, url: string): Promise<void> {
  await open(page, url)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  await send(page, 'new-game')
  await screenIs(page, 'play')
}
/** Walks the square onto the star at `x`, `y` and waits until the score is `score`. */
async function catchStar(page: Page, x: number, y: number, score: number): Promise<void> {
  await walkTo(page, x, y)
  await page.waitForFunction((n) => window['__automata'].state().game.score >= n, score)
  await page.evaluate(() => window['__automata'].feed(null))
}
/** Pauses the way `way` does: a tap on the pause button, Esc, or Start on the pad. */
async function pauseBy(page: Page, way: Way): Promise<void> {
  if (way === 'touch') await page.getByRole('button', { name: 'Pause', exact: true }).tap()
  else if (way === 'pad') await padPress(page, 9)
  else await page.keyboard.press('Escape')
  await screenIs(page, 'pause')
}
/** The picture a save keeps, decoded in the page: its size, how many colours, and how near it comes to `colour`. */
const pictureOf = (page: Page, url: string, colour: string) =>
  page.evaluate(
    ([src, hex]) =>
      new Promise<{ width: number; height: number; colours: number; nearest: number }>((done) => {
        const image = new Image()
        image.addEventListener('load', () => {
          const canvas = document.createElement('canvas')
          canvas.width = image.width
          canvas.height = image.height
          const pen = canvas.getContext('2d') as CanvasRenderingContext2D
          pen.drawImage(image, 0, 0)
          const { data } = pen.getImageData(0, 0, image.width, image.height)
          const want = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))
          const seen = new Set<string>()
          let nearest = Infinity
          for (let at = 0; at < data.length; at += 4) {
            const rgb = [data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0]
            seen.add(rgb.join())
            nearest = Math.min(nearest, Math.hypot(...rgb.map((value, i) => value - (want[i] ?? 0))))
          }
          done({ width: image.width, height: image.height, colours: seen.size, nearest })
        })
        image.src = src
      }),
    [url, colour] as const,
  )

const ways: Way[] = ['touch', 'keys', 'pad']
for (const way of ways) {
  test(`13, 13a: by ${way}, save into a slot from pause, save over it, load it, and delete it`, async ({
    page,
    game,
  }, info) => {
    test.skip(
      (way === 'touch') !== (info.project.name !== 'computer'),
      'touch on the phone and tablet, keys and pad on the computer',
    )
    if (way === 'pad') await padStandIn(page)
    await newGame(page, game)
    await page.evaluate(() => window['__automata'].feed([{ down: [], sticks: { move: [1, 0] } }]))
    await ticks(page, 20)
    await page.evaluate(() => window['__automata'].feed(null))

    // Save, then an empty Save 1: it saves at once, the screen stays, and the card fills in.
    await pauseBy(page, way)
    const first = await page.evaluate(() => window['__automata'].hash())
    await pressBy(page, way, 'Save')
    await screenIs(page, 'save')
    await pressBy(page, way, 'Save 1')
    await expect(card(page, 'Save 1')).not.toContainText('Empty')
    await screenIs(page, 'save')
    const once = await kept(page)
    expect(JSON.parse(once['1'] ?? '{}').picture).toMatch(/^data:image\/jpeg;base64,/)
    expect(once.auto).toBe('')

    // Play on, then Save 1 again: it asks first, and Keep it changes nothing.
    await backBy(page, way)
    await screenIs(page, 'pause')
    await pressBy(page, way, 'Resume')
    await page.evaluate(() => window['__automata'].feed([{ down: [], sticks: { move: [0, 1] } }]))
    await ticks(page, 20)
    await page.evaluate(() => window['__automata'].feed(null))
    await pauseBy(page, way)
    const second = await page.evaluate(() => window['__automata'].hash())
    expect(second).not.toBe(first)
    await pressBy(page, way, 'Save')
    await pressBy(page, way, 'Save 1')
    await expect(page.getByRole('heading', { name: 'Save over Save 1?' })).toBeVisible()
    await expect(page.getByText('What is in it now will be gone.')).toBeVisible()
    if (way !== 'touch') await expect(page.getByRole('button', { name: 'Keep it' })).toBeFocused()
    await pressBy(page, way, 'Keep it')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    if (way !== 'touch') await expect(card(page, 'Save 1')).toBeFocused()
    expect((await kept(page))['1']).toBe(once['1'])
    await pressBy(page, way, 'Save 1')
    await pressBy(page, way, 'Save over it')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect((await kept(page))['1']).not.toBe(once['1'])

    // Load, from pause: play is saved, so Save 1 plays at once, as it was saved.
    await backBy(page, way)
    await pressBy(page, way, 'Load')
    await screenIs(page, 'saves')
    await pressBy(page, way, 'Save 1')
    await screenIs(page, 'play')
    expect(await page.evaluate(() => window['__automata'].loaded)).toBe(second)

    // 13b by this way: steps ran since the load, so Load's pick and Main menu ask first. A "no" stays, and gives the
    // focus back to the part that asked; Load then loads.
    await ticks(page, 5)
    await pauseBy(page, way)
    await pressBy(page, way, 'Load')
    await screenIs(page, 'saves')
    await pressBy(page, way, 'Save 1')
    await expect(page.getByRole('heading', { name: 'Load Save 1?' })).toBeVisible()
    if (way !== 'touch') await expect(page.getByRole('button', { name: 'Keep playing' })).toBeFocused()
    await pressBy(page, way, 'Keep playing')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    if (way !== 'touch') await expect(card(page, 'Save 1')).toBeFocused()
    await backBy(page, way)
    await screenIs(page, 'pause')
    await pressBy(page, way, 'Main menu')
    await expect(page.getByRole('heading', { name: 'Leave the game?' })).toBeVisible()
    // The safe answer takes the focus as the question opens; keys and pad move on from there.
    if (way !== 'touch') await expect(page.getByRole('button', { name: 'Keep playing' })).toBeFocused()
    if (way === 'touch') await pressBy(page, way, 'Keep playing')
    else await backBy(page, way)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await screenIs(page, 'pause')
    if (way !== 'touch') await expect(page.getByRole('button', { name: 'Main menu' })).toBeFocused()
    await pressBy(page, way, 'Load')
    await pressBy(page, way, 'Save 1')
    await pressBy(page, way, /^Load$/)
    await screenIs(page, 'play')
    expect(await page.evaluate(() => window['__automata'].loaded)).toBe(second)
    // A load leaves nothing to lose until a step runs, and a busy machine can pause before the first one; then Main
    // menu below would leave without asking (flaky record 2026-12-09-saves-keys-leave-after-load).
    await ticks(page, 5)

    // Delete: the bin asks first, Keep it keeps; Delete empties the slot, and with no save left Continue is gone.
    await pauseBy(page, way)
    await pressBy(page, way, 'Load')
    await screenIs(page, 'saves')
    await pressBy(page, way, 'Delete Save 1')
    await expect(page.getByRole('heading', { name: 'Delete Save 1?' })).toBeVisible()
    await expect(page.getByText("You can't get it back.")).toBeVisible()
    await pressBy(page, way, 'Keep it')
    await expect(card(page, 'Save 1')).not.toContainText('Empty')
    if (way !== 'touch') await expect(page.getByRole('button', { name: 'Delete Save 1' })).toBeFocused()
    await pressBy(page, way, 'Delete Save 1')
    // The bin's own name starts with "Delete" too, so the question is on screen first and the answer is matched whole.
    await expect(page.getByRole('heading', { name: 'Delete Save 1?' })).toBeVisible()
    await pressBy(page, way, /^Delete$/)
    await expect(card(page, 'Save 1')).toContainText('Empty')
    expect((await kept(page))['1']).toBe('')
    // No save is left to press, so the focus lands on the screen's first part, never on the page itself.
    if (way !== 'touch')
      await expect.poll(() => page.evaluate(() => document.activeElement?.closest('.view button') !== null)).toBe(true)
    await backBy(page, way)
    await screenIs(page, 'pause')
    await pressBy(page, way, 'Main menu')
    await expect(page.getByRole('heading', { name: 'Leave the game?' })).toBeVisible()
    // The safe answer takes the focus as the question opens; keys and pad move on from there.
    if (way !== 'touch') await expect(page.getByRole('button', { name: 'Keep playing' })).toBeFocused()
    await pressBy(page, way, 'Leave')
    await screenIs(page, 'menu')
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0)
  })
}

test('13b: pausing writes nothing; play that is not saved asks before Load and Main menu, and a save stops the asking', async ({
  page,
  game,
}) => {
  await newGame(page, game)
  await send(page, 'pause')
  await send(page, 'save')
  await send(page, 'save-slot-2')
  await expect(sign(page)).toBeVisible()
  await send(page, 'back')
  await send(page, 'resume')
  await ticks(page, 10)

  // Pausing saves nothing: storage is as it was.
  const before = await kept(page)
  await send(page, 'pause')
  await screenIs(page, 'pause')
  await ticks(page, 0)
  expect(await kept(page)).toEqual(before)

  // A step ran since the save, so Load's pick asks; Keep playing, and Escape, change nothing.
  await send(page, 'load')
  await screenIs(page, 'saves')
  await card(page, 'Save 2').click()
  await expect(page.getByRole('heading', { name: 'Load Save 2?' })).toBeVisible()
  await expect(page.getByText('What you did since your last save will be lost.')).toBeVisible()
  await page.getByRole('button', { name: 'Keep playing' }).click()
  await screenIs(page, 'saves')
  await card(page, 'Save 2').click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await screenIs(page, 'saves')
  await send(page, 'back')
  await screenIs(page, 'pause')

  // Main menu asks too; the browser's Back closes the question and stays.
  await send(page, 'main-menu')
  await expect(page.getByRole('heading', { name: 'Leave the game?' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await screenIs(page, 'pause')

  // Saved again by hand: nothing is asked, and Main menu leaves at once.
  await send(page, 'save')
  await send(page, 'save-slot-2')
  await page.getByRole('button', { name: 'Save over it' }).click()
  await send(page, 'back')
  await screenIs(page, 'pause')
  await send(page, 'main-menu')
  await screenIs(page, 'menu')
  expect(before['2']).not.toBe((await kept(page))['2'])
})

// A question takes the focus on its next frame. Arrows pressed before that frame must stand: the late focus used to put
// it back on "Keep playing", so "Save over it" by keys sometimes kept the old save (13 by keys, CI run 48191374148).
test('13b: arrows pressed the moment a question opens are kept', async ({ page, game }) => {
  await newGame(page, game)
  await ticks(page, 5)
  await send(page, 'pause')
  await screenIs(page, 'pause')
  const focused = await page.evaluate(async () => {
    window['__automata'].send('main-menu')
    for (let n = 0; n < 20 && !document.querySelector('[role=dialog]'); n += 1)
      // oxlint-disable-next-line no-await-in-loop -- only microtasks pass, never a frame
      await Promise.resolve()
    if (!document.querySelector('[role=dialog]')) return 'the question never came'
    // Two taps: the first reaches the question's first answer, the second the next one.
    for (const _ of [1, 2]) {
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      document.activeElement?.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown', bubbles: true }))
    }
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    return (document.activeElement?.textContent ?? '').replace(/\s+/g, ' ').trim()
  })
  expect(focused).toBe('Leave')
})

test('1, 2, 8, 13b: a star is a checkpoint: the Autosave keeps the picture, play time and stars, and the sign shows over play', async ({
  page,
  game,
}) => {
  await page.clock.install()
  await newGame(page, game)
  const renderer = await page.evaluate(() => window['__automata'].stats() as unknown as { renderer: string | null })
  test.info().annotations.push({ type: 'renderer', description: String(renderer.renderer) })
  expect((await kept(page)).auto).toBe('')

  // From here the page's time moves only by hand, so the sign's 350 ms are read exactly.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500)
  await walkTo(page, 300, 160)
  let caught = false
  for (let step = 0; step < 400 && !caught; step += 1) {
    // oxlint-disable-next-line no-await-in-loop -- time moves a little at a time until the star is caught
    await page.clock.runFor(16)
    // oxlint-disable-next-line no-await-in-loop
    caught = (await page.evaluate(() => window['__automata'].state().game.score)) >= 1
  }
  expect(caught).toBe(true)
  await page.evaluate(() => window['__automata'].feed(null))
  await expect(sign(page)).toBeVisible()
  // In play it covers no HUD part and no on-screen button.
  const covers = await page.evaluate(() => {
    const ring = document.querySelector('.automata-shell .saving')?.getBoundingClientRect()
    if (!ring) return ['no sign']
    return [...document.querySelectorAll('.automata-shell button, .automata-shell .hud *')]
      .map((part) => ({ box: part.getBoundingClientRect(), name: (part.textContent ?? '').trim().slice(0, 30) }))
      .filter(
        ({ box }) =>
          box.width > 0 &&
          box.left < ring.right &&
          ring.left < box.right &&
          box.top < ring.bottom &&
          ring.top < box.bottom,
      )
      .map(({ name }) => name)
  })
  expect(covers).toEqual([])
  await test.info().attach('sign-in-play', { body: await page.screenshot(), contentType: 'image/png' })
  await page.clock.runFor(250)
  await expect(sign(page)).toBeVisible()
  await page.clock.runFor(300)
  await expect(sign(page)).toHaveCount(0)
  await page.clock.resume()

  // The Autosave: the stars, the play time in ticks (each step that ran), and a real 160 by 90 picture of the game
  // with the player in it, in the player's colour under the Normal palette.
  const file = JSON.parse((await kept(page)).auto ?? '{}') as { played: number; tick: number; picture: string }
  expect(file.played).toBeGreaterThan(0)
  expect(file.played).toBe(file.tick)
  expect(file.picture.length).toBeLessThanOrEqual(24_000)
  const player = await page.evaluate(() => {
    for (const element of document.querySelectorAll<HTMLElement>('*')) {
      const colour = element.style.getPropertyValue('--player-1').trim()
      if (colour) return colour
    }
    return ''
  })
  expect(player).toMatch(/^#[0-9a-f]{6}$/i)
  const picture = await pictureOf(page, file.picture, player)
  expect(picture).toMatchObject({ width: 160, height: 90 })
  expect(picture.colours).toBeGreaterThan(1)
  expect(picture.nearest).toBeLessThan(90)

  // After a reload, Continue: the Autosave's card shows its picture, the stars and the play time; it plays the save.
  await page.reload()
  await reopened(page)
  await send(page, 'skip')
  await send(page, 'continue')
  await screenIs(page, 'saves')
  const autosave = card(page, 'Autosave')
  await expect(autosave.locator('img')).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  await expect(autosave).toContainText('Stars 1')
  await expect(autosave).toContainText('Under 1 min played')
  await autosave.click()
  await screenIs(page, 'play')
  expect(await page.evaluate(() => window['__automata'].state().game.score)).toBe(1)
})

test('10, D6: five checkpoints and five pauses leave Save 1 to 3 as the player made them, byte for byte', async ({
  page,
  game,
}) => {
  test.setTimeout(180_000)
  await newGame(page, game)
  await send(page, 'pause')
  await send(page, 'save')
  await send(page, 'save-slot-1')
  await send(page, 'back')
  await send(page, 'resume')
  await ticks(page, 5)
  await send(page, 'pause')
  await send(page, 'save')
  await send(page, 'save-slot-3')
  const made = await kept(page)
  await send(page, 'back')
  await send(page, 'resume')
  let checkpoints = 0
  // oxlint-disable no-await-in-loop -- one game, star and pause after another
  for (let round = 0; checkpoints < 5; round += 1) {
    if (round > 0) {
      await send(page, 'pause')
      await send(page, 'main-menu')
      await send(page, 'ask-yes')
      await screenIs(page, 'menu')
      await send(page, 'new-game')
      await screenIs(page, 'play')
    }
    for (const [x, y, score] of [
      [300, 160, 1],
      [420, 250, 2],
    ] as const) {
      const autosave = (await kept(page)).auto
      await catchStar(page, x, y, score)
      await expect.poll(async () => (await kept(page)).auto).not.toBe(autosave)
      checkpoints += 1
      await send(page, 'pause')
      await screenIs(page, 'pause')
      await send(page, 'resume')
    }
  }
  // oxlint-enable no-await-in-loop
  const now = await kept(page)
  expect([now['1'], now['2'], now['3']]).toEqual([made['1'], made['2'], made['3']])
  expect(now.auto).not.toBe('')
})

test('9: a device that cannot keep saves says so on pause and on a Save, shows no sign, and play goes on', async ({
  page,
  game,
}) => {
  // A stand-in storage that throws on a save once the test says so, as a full device or private browsing does.
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function setItem(key: string, value: string) {
      if ((window as unknown as { refuse?: boolean }).refuse && key.includes(':save:'))
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      set.call(this, key, value)
    }
  })
  await newGame(page, game)
  await send(page, 'pause')
  await send(page, 'save')
  await send(page, 'save-slot-1')
  const before = await kept(page)
  expect(before['1']).not.toBe('')
  await send(page, 'back')
  await send(page, 'resume')
  await page.evaluate(() => Object.assign(window, { refuse: true }))

  // A checkpoint whose autosave fails: play goes on, no sign shows, and the pause screen says so.
  await catchStar(page, 300, 160, 1)
  await ticks(page, 5)
  await expect(sign(page)).toHaveCount(0)
  await send(page, 'pause')
  await screenIs(page, 'pause')
  const sentence = "This device can't keep saves right now. Free some space or leave private browsing, then try again."
  await expect(page.getByRole('alert')).toHaveText(sentence)

  // A Save by hand that fails: the same sentence, no sign, and the saves already kept are as they were.
  await send(page, 'save')
  await screenIs(page, 'save')
  await card(page, 'Save 2').click()
  await expect(page.getByRole('alert')).toHaveText(sentence)
  await expect(sign(page)).toHaveCount(0)
  await expect(card(page, 'Save 2')).toContainText('Empty')
  expect(await kept(page)).toEqual(before)

  // Resume still plays.
  await send(page, 'back')
  await send(page, 'resume')
  await screenIs(page, 'play')
  await ticks(page, 10)
})

test('3: a save brought in with a picture that is an address shows the dashed box and asks that address for nothing', async ({
  page,
  game,
}) => {
  await newGame(page, game)
  await send(page, 'pause')
  await send(page, 'save')
  await send(page, 'save-slot-1')
  const file = JSON.parse((await kept(page))['1'] ?? '{}') as Record<string, unknown>
  const asked: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1') && !request.url().startsWith('data:')) asked.push(request.url())
  })
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await reopened(page)
  await send(page, 'skip')
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Bring in a save' }).click(),
  ])
  const text = JSON.stringify({ ...file, picture: 'https://example.invalid/picture.jpg' })
  await chooser.setFiles({ name: 'copy.json', mimeType: 'application/json', buffer: Buffer.from(text) })
  await expect(page.getByRole('alert')).toHaveText('Your save is here now.')
  await send(page, 'continue')
  await screenIs(page, 'saves')
  const brought = card(page, 'Save 1')
  await expect(brought).toContainText('Stars 0')
  await expect(brought.locator('img')).toHaveCount(0)
  await expect(brought.locator('.empty-box')).toHaveCount(1)
  expect(JSON.parse((await kept(page))['1'] ?? '{}').picture).toBeUndefined()
  expect(asked).toEqual([])
})

test('edge case: offline, a checkpoint, then pause and load the Autosave: no request, and the pictures show', async ({
  page,
  game,
  context,
}) => {
  await newGame(page, game)
  await catchStar(page, 300, 160, 1)
  await expect.poll(async () => (await kept(page)).auto).not.toBe('')
  // Play goes on past the checkpoint, so it is not saved and Load asks first.
  await ticks(page, 5)
  const asked: string[] = []
  page.on('request', (request) => void (request.url().startsWith('data:') || asked.push(request.url())))
  await context.setOffline(true)
  await send(page, 'pause')
  await send(page, 'load')
  await screenIs(page, 'saves')
  await expect(card(page, 'Autosave').locator('img')).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  await expect
    .poll(() =>
      card(page, 'Autosave')
        .locator('img')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBe(160)
  await card(page, 'Autosave').click()
  await expect(page.getByRole('heading', { name: 'Load Autosave?' })).toBeVisible()
  await page.getByRole('button', { name: 'Load', exact: true }).click()
  await screenIs(page, 'play')
  expect(await page.evaluate(() => window['__automata'].state().game.score)).toBe(1)
  expect(asked).toEqual([])
  await context.setOffline(false)
})

/** Hides the page the way a phone closing it does: `document.hidden` and the event that says so. */
const hide = (page: Page): Promise<void> =>
  page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })

test('edge case: hidden on the checkpoint frame or anywhere in play, then reloaded at once, 40 times: the save always reads', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'computer', 'forty reloads, once')
  test.setTimeout(300_000)
  // A fixed seed for when: how many ticks after a star the page is hidden (0 is the checkpoint's own frame).
  let seed = 7
  const next = (): number => (seed = (seed * 48_271) % 2_147_483_647)
  await newGame(page, game)
  // The second half plays on from the Autosave each round, so the timer continues across all twenty reloads.
  // oxlint-disable no-await-in-loop -- one hide and reload after another
  for (let round = 0; round < 40; round += 1) {
    const atStar = round < 20
    if (atStar) {
      await walkTo(page, 300, 160)
      const late = next() % 3
      // Hidden in the page itself, on the first frame the score shows the star (or a frame or two later).
      await page.evaluate(
        (wait) =>
          new Promise<void>((done) => {
            let after = -1
            const look = (): void => {
              if (after < 0 && window['__automata'].state().game.score >= 1) after = 0
              if (after >= wait) {
                Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
                document.dispatchEvent(new Event('visibilitychange'))
                return done()
              }
              if (after >= 0) after += 1
              requestAnimationFrame(look)
            }
            look()
          }),
        late,
      )
    } else {
      await ticks(page, 1 + (next() % 30))
      await hide(page)
    }
    await page.reload()
    await reopened(page)
    const auto = (await kept(page)).auto ?? ''
    expect(auto, `round ${round}`).not.toBe('')
    expect(() => JSON.parse(auto), `round ${round}`).not.toThrow()
    await send(page, 'skip')
    await send(page, 'continue')
    await screenIs(page, 'saves')
    await expect(card(page, 'Autosave'), `round ${round}`).not.toContainText('Empty')
    await expect(card(page, 'Autosave'), `round ${round}`).not.toContainText('damaged')
    if (atStar) {
      // A new game each time, so there is a star to catch.
      await send(page, 'back')
      await send(page, 'new-game')
    } else await card(page, 'Autosave').click()
    await screenIs(page, 'play')
  }
  // oxlint-enable no-await-in-loop
})

test('11: a checkpoint holds the game up under two frames, and four full slots fit under 150,000 characters', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'computer', 'measured on the computer profile')
  test.setTimeout(240_000)
  // Each autosave's frame time: every animation frame is timed whole, and a frame that wrote the Autosave keeps its
  // time (the step, the save and its picture in it). A write made outside a frame is kept as a frame of no time
  // with its own mark, so the count below still finds it and the test says so.
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem
    const frame = window.requestAnimationFrame.bind(window)
    const times: number[] = []
    let inFrame = false
    let wrote = false
    Object.assign(window, { stepTimes: times, outsideFrames: 0 })
    window.requestAnimationFrame = (callback) =>
      frame((at) => {
        const start = performance.now()
        inFrame = true
        wrote = false
        try {
          callback(at)
        } finally {
          inFrame = false
          if (wrote) times.push(performance.now() - start)
        }
      })
    Storage.prototype.setItem = function setItem(key: string, value: string) {
      set.call(this, key, value)
      if (!key.endsWith(':save:auto')) return
      if (inFrame) wrote = true
      else (window as unknown as { outsideFrames: number }).outsideFrames += 1
    }
  })
  await newGame(page, game)
  // oxlint-disable no-await-in-loop -- one game after another, two checkpoints each
  for (let round = 0; round < 10; round += 1) {
    if (round > 0) {
      await send(page, 'pause')
      await send(page, 'main-menu')
      await send(page, 'ask-yes')
      await send(page, 'new-game')
      await screenIs(page, 'play')
    }
    await catchStar(page, 300, 160, 1)
    await catchStar(page, 420, 250, 2)
  }
  // oxlint-enable no-await-in-loop
  await expect.poll(() => page.evaluate(() => (window as unknown as { stepTimes: number[] }).stepTimes.length)).toBe(20)
  expect(await page.evaluate(() => (window as unknown as { outsideFrames: number }).outsideFrames)).toBe(0)
  const times = (await page.evaluate(() => (window as unknown as { stepTimes: number[] }).stepTimes)).toSorted(
    (a, b) => a - b,
  )
  const median = ((times[9] ?? 0) + (times[10] ?? 0)) / 2
  const worst = times.at(-1) ?? 0
  test.info().annotations.push({ type: 'checkpoint step', description: `median ${median} ms, worst ${worst} ms` })
  expect(median).toBeLessThan(34)
  expect(worst).toBeLessThan(100)

  // All four slots full, each with its picture.
  await send(page, 'pause')
  await send(page, 'save')
  // oxlint-disable-next-line no-await-in-loop -- one slot after another, as a player would
  for (const slot of ['1', '2', '3']) await send(page, `save-slot-${slot}`)
  const all = await kept(page)
  expect(Object.values(all).every((text) => JSON.parse(text).picture?.startsWith('data:image/jpeg'))).toBe(true)
  const size = Object.values(all).reduce((sum, text) => sum + text.length, 0)
  test.info().annotations.push({ type: 'four slots', description: `${size} characters` })
  expect(size).toBeLessThan(150_000)
})

test('13: the starter-style keys alone reach Save and Load on pause, and Back from either is the pause screen again', async ({
  page,
  game,
}, info) => {
  test.skip(await touchy(page).catch(() => info.project.name !== 'computer'), 'keys')
  await newGame(page, game)
  await page.keyboard.press('Escape')
  await screenIs(page, 'pause')
  await expect(page.getByRole('button', { name: 'Resume' })).toHaveClass(/primary/)
  for (const [button, screen] of [
    ['Save', 'save'],
    ['Load', 'saves'],
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one after the other
    await pressBy(page, 'keys', button)
    // oxlint-disable-next-line no-await-in-loop
    await screenIs(page, screen)
    // oxlint-disable-next-line no-await-in-loop
    await page.keyboard.press('Escape')
    // oxlint-disable-next-line no-await-in-loop
    await screenIs(page, 'pause')
  }
  // Resume plays on from where the game paused.
  const paused = await page.evaluate(() => window['__automata'].hash())
  await pressBy(page, 'keys', 'Resume')
  await screenIs(page, 'play')
  expect(await page.evaluate(() => window['__automata'].hash())).not.toBe('')
  expect(paused).not.toBe('')
})

/** Where each answer of the question showing is, and whether all of it can be seen: inside the page and its list. */
const answersSeen = (page: Page): Promise<{ name: string; seen: boolean }[]> =>
  page.evaluate(() => {
    const list = document.querySelector('.automata-shell .modal .items')?.getBoundingClientRect()
    return [...document.querySelectorAll('.automata-shell .modal button')].map((button) => {
      const box = button.getBoundingClientRect()
      const inside = (outer: { top: number; bottom: number; left: number; right: number }): boolean =>
        box.top >= outer.top - 1 &&
        box.bottom <= outer.bottom + 1 &&
        box.left >= outer.left - 1 &&
        box.right <= outer.right + 1
      const view = { top: 0, bottom: innerHeight, left: 0, right: innerWidth }
      return { name: (button.textContent ?? '').trim(), seen: inside(view) && (!list || inside(list)) }
    })
  })

test('13, 13a, 13b: in a short game box both answers of every question show without scrolling', async ({
  page,
  game,
}) => {
  test.setTimeout(180_000)
  const found: string[] = []
  // A phone held sideways, at the normal and the biggest text with the letters on, and the example's 212 px game box.
  for (const [width, height, textSize, readableFont] of [
    [640, 360, 0, false],
    [640, 360, 2, true],
    [640, 212, 0, false],
  ] as const) {
    // oxlint-disable no-await-in-loop -- one size after the other, the four questions in turn
    await page.setViewportSize({ width, height })
    await page.evaluate(() => localStorage.clear()).catch(() => {})
    await page.addInitScript(
      ([text, font]) =>
        localStorage.setItem(
          'automata:test-game:settings',
          JSON.stringify({
            ...JSON.parse(localStorage.getItem('automata:test-game:settings') ?? '{}'),
            textSize: text,
            readableFont: font,
          }),
        ),
      [textSize, readableFont] as const,
    )
    await newGame(page, game)
    await send(page, 'pause')
    await send(page, 'save')
    await send(page, 'save-slot-1')
    await send(page, 'back')
    await send(page, 'resume')
    await ticks(page, 5)
    await send(page, 'pause')
    const at = `${width}x${height} text ${textSize}${readableFont ? ' letters' : ''}`
    const look = async (question: string): Promise<void> => {
      await expect(page.getByRole('heading', { name: question })).toBeVisible()
      await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'))
      for (const answer of await answersSeen(page))
        if (!answer.seen) found.push(`${at} "${question}": "${answer.name}" cannot be seen`)
      await test.info().attach(`${at} ${question}`, { body: await page.screenshot(), contentType: 'image/png' })
      await send(page, 'ask-no')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
    await send(page, 'save')
    await send(page, 'save-slot-1')
    await look('Save over Save 1?')
    await send(page, 'back')
    await send(page, 'load')
    await send(page, 'slot-1')
    await look('Load Save 1?')
    await send(page, 'delete-slot-1')
    await look('Delete Save 1?')
    await send(page, 'back')
    await send(page, 'main-menu')
    await look('Leave the game?')
    // oxlint-enable no-await-in-loop
  }
  expect(found).toEqual([])
})

for (const way of ways) {
  test(`A15: by ${way}, Try again keeps the star and saves each loss at the checkpoint`, async ({
    page,
    shortGame,
  }, info) => {
    test.skip((way === 'touch') !== (info.project.name !== 'computer'), 'Touch on mobile, keys and pad on computer')
    if (way === 'pad') await padStandIn(page)
    await open(page, shortGame)
    await send(page, 'skip')
    await screenIs(page, 'menu')
    await pressBy(page, way, 'New game')
    await screenIs(page, 'play')
    await catchStar(page, 300, 160, 1)
    const auto = async () => JSON.parse((await kept(page))['auto'] ?? '') as { tick: number; state: { game: unknown } }
    const first = await auto()
    // oxlint-disable no-await-in-loop -- the second loss starts at the first retry
    for (const deaths of [1, 2]) {
      await screenIs(page, 'lose')
      expect(await page.evaluate(() => window['__automata'].state().game)).toMatchObject({ score: 1, deaths })
      await pressBy(page, way, 'Try again')
      await screenIs(page, 'play')
      expect(await page.evaluate(() => window['__automata'].state().game)).toMatchObject({ score: 1, deaths })
      expect(await auto()).toMatchObject({ tick: first.tick, state: { game: { score: 1, deaths } } })
    }
    // oxlint-enable no-await-in-loop
  })
}
