// Step 4, criteria 19 and 21: Colours offers the palettes for eyes that mix colours up, each with its two player colours;
// the choice shows at once on every screen and the HUD, and holds across a reload. In the game's own picture only the
// colours that matter change: the players are drawn in their palette colours (owner 2026-12-08), nothing else is.
import type { Page } from '@playwright/test'
import {
  expect,
  keptSettings,
  open,
  players,
  pressBy,
  reopened,
  screenIs,
  test,
  withoutRecordIds,
} from '../lib/fixture.ts'

const send = (page: Page, event: string): Promise<void> => page.evaluate((e) => window['__automata'].send(e), event)
const touchScreen = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)
const names = ['Normal', 'Red is hard to see', 'Green is hard to see', 'Blue is hard to see']

/** Goes to the Colours screen from the start, by events (the way there is not what is tested here). */
async function toColours(page: Page): Promise<void> {
  // oxlint-disable-next-line no-await-in-loop -- one screen after the other
  for (const event of ['skip', 'settings', 'accessibility', 'colours']) await send(page, event)
  await screenIs(page, 'colours')
}

/** The shell root's value for a token, as every part reads it. */
const token = (page: Page, name: string): Promise<string> =>
  page.evaluate((n) => getComputedStyle(document.querySelector('.automata-shell') as Element).getPropertyValue(n), name)

test('21: Colours shows four one-of-four choices with their player colours; a choice shows at once and is kept', async ({
  page,
  game,
}) => {
  await open(page, game)
  await toColours(page)
  const radios = page.getByRole('radio')
  await expect(radios).toHaveCount(4)
  expect((await radios.locator('.lbl').allInnerTexts()).map((text) => text.trim())).toEqual(names)
  // oxlint-disable-next-line no-await-in-loop -- each choice in turn
  for (const radio of await radios.all()) await expect(radio.locator('.swatch')).toHaveCount(2)
  await expect(page.getByRole('radio', { name: 'Normal' })).toHaveAttribute('aria-checked', 'true')
  const normal = await token(page, '--player-1')

  await pressBy(page, (await touchScreen(page)) ? 'touch' : 'keys', 'Red is hard to see')
  await expect(page.getByRole('radio', { name: 'Red is hard to see' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('radio', { name: 'Normal' })).toHaveAttribute('aria-checked', 'false')
  // At once: the root's player colour is the palette's, and the swatches it showed are the colours it gives.
  const red = await token(page, '--player-1')
  expect(red).not.toBe(normal)
  const swatch = await page
    .getByRole('radio', { name: 'Red is hard to see' })
    .locator('.swatch')
    .first()
    .evaluate((part) => getComputedStyle(part).backgroundColor)
  expect(swatch).toBe('rgb(0, 114, 178)')
  expect(red).toBe('#0072b2')
  expect(await token(page, '--player-2')).toBe('#a86a00')

  await page.reload()
  await reopened(page)
  expect((await keptSettings(page))['palette']).toBe(1)
  await toColours(page)
  await expect(page.getByRole('radio', { name: 'Red is hard to see' })).toHaveAttribute('aria-checked', 'true')
})

/** Serves the test game with two players and a chip marked for each, with a bar for each player. */
async function twoPlayers(page: Page): Promise<void> {
  await page.route('**/config/controls.json', async (route) => {
    const response = await route.fetch()
    const controls = (await response.json()) as { players: object[] }
    controls.players = [{}, { keys: { move: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], jump: ['KeyF'] } }]
    await route.fulfill({ response, json: withoutRecordIds(controls) })
  })
  await page.route('**/screens/hud.json', async (route) => {
    const response = await route.fetch()
    const hud = (await response.json()) as { items: object[] }
    for (const player of [0, 1]) {
      hud.items.push({ type: 'text', shows: 'game.score', label: 'stars', where: 'bottom-left', player })
      hud.items.push({ type: 'bar', shows: 'game.share', label: 'time', where: 'bottom-right', player })
    }
    await route.fulfill({ response, json: withoutRecordIds(hud) })
  })
}

/** The colour the game drew in the middle of player 1's square, read from the picture in the frame it was drawn. */
async function playerOneDrawn(page: Page): Promise<string> {
  const [one] = await players(page)
  return page.evaluate(
    ([x, y]) =>
      new Promise<string>((resolve, reject) =>
        requestAnimationFrame(() => {
          const canvas = document.querySelector('[data-automata=box] canvas:last-of-type') as HTMLCanvasElement
          const shown = window['__automata'].view()
          const across = (shown.scale * canvas.width) / shown.canvas.width
          const down = (shown.scale * canvas.height) / shown.canvas.height
          // Copy the same frame on WebGPU and WebGL. A WebGPU canvas cannot give a WebGL context.
          const sample = document.createElement('canvas').getContext('2d')
          if (!sample) return reject(new Error('Cannot read the frame.'))
          sample.drawImage(
            canvas,
            Math.round((x - shown.view.left) * across),
            Math.round((y - shown.view.top) * down),
            1,
            1,
            0,
            0,
            1,
            1,
          )
          const out = sample.getImageData(0, 0, 1, 1).data
          resolve(`rgb(${out[0]}, ${out[1]}, ${out[2]})`)
        }),
      ),
    [(one?.x ?? 0) + 8, (one?.y ?? 0) + 8] as const,
  )
}

/** Each player's mark fill and bar fill, read from the page, in player order. */
const playerFills = (page: Page): Promise<{ mark: string; bar: string }[]> =>
  page.evaluate(() => {
    const marks = [...document.querySelectorAll('.hud .chip.text .mark svg')]
    const bars = [...document.querySelectorAll('.hud .chip.bar .bar i')]
    return marks.map((mark, i) => ({
      mark: getComputedStyle(mark).fill,
      bar: bars[i] ? getComputedStyle(bars[i]).backgroundColor : '',
    }))
  })

for (const palette of [0, 3])
  test(`19: under palette ${palette} each player's mark and bar on the HUD are that player's colour, and the menu follows`, async ({
    page,
    game,
  }) => {
    await twoPlayers(page)
    await page.addInitScript((chosen) => {
      if (!localStorage.getItem('automata:test-game:settings'))
        localStorage.setItem('automata:test-game:settings', JSON.stringify({ palette: chosen }))
    }, palette)
    await open(page, game)
    await send(page, 'skip')
    await screenIs(page, 'menu')
    // The menu with the focus on its main button, for the reviewer to see the focus ring in this palette.
    if (!(await touchScreen(page))) await page.keyboard.press('ArrowDown')
    await test.info().attach(`menu-palette-${palette}`, { body: await page.screenshot(), contentType: 'image/png' })
    const focus = await token(page, '--focus')
    expect(focus).toBe(palette === 3 ? '#c2185b' : '#2f5bff')

    await send(page, 'new-game')
    await screenIs(page, 'play')
    await expect(page.locator('.hud .chip.text .mark')).toHaveCount(2)
    const expected = palette === 3 ? ['rgb(213, 94, 0)', 'rgb(0, 124, 122)'] : ['rgb(47, 91, 255)', 'rgb(194, 65, 12)']
    expect(await playerFills(page)).toEqual(expected.map((colour) => ({ mark: colour, bar: colour })))
    // The game draws player 1 in the same colour, and still does after a reload.
    expect(await playerOneDrawn(page)).toBe(expected[0])
    await page.reload()
    await reopened(page)
    await send(page, 'skip')
    await send(page, 'new-game')
    await screenIs(page, 'play')
    expect(await playerOneDrawn(page)).toBe(expected[0])
    // The marks keep their shapes and words, so the players never differ by colour alone.
    expect(await page.locator('.hud .chip.text .mark').allInnerTexts()).toEqual(['Player 1', 'Player 2'])
    await test.info().attach(`hud-palette-${palette}`, { body: await page.screenshot(), contentType: 'image/png' })
  })
