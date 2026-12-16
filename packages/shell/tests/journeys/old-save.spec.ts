// A save made before the test game moved its stars and players into the world (version 1, the test game at 9a45ec5^1)
// still plays on in version 2: brought in as a file, it moves forward by the game's `world` step and goes on where it
// was, not on the win screen (FI-3-s, criterion L2-4). The fixture was written by running that game to tick 31 with
// no input: `bun make-save.ts` beside its src/game.ts at 9a45ec5^1, with `createSaves(...).write('1', state)`.
import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, open, screenIs, test } from '../lib/fixture.ts'

type Thing = { position2D?: { x: number; y: number }; star?: true; shape2D?: { color: string } }
type Seen = { tick: number; outcome: string | null; game: Record<string, unknown>; entities?: Thing[] }

const old = readFileSync(new URL('../fixtures/saves/test-game-version-1.json', import.meta.url), 'utf8')
const oldStars = (JSON.parse(old) as { state: { game: { stars: [number, number][] } } }).state.game.stars
const seen = (page: Page): Promise<Seen> => page.evaluate(() => window['__automata'].state() as unknown as Seen)

/**
 * The colour of the picture at a point of the game's own pixels, as `#rrggbb`, read from a screenshot. The canvas
 * fills the game's box and shows the view (step 10c), so the point is found through the test API's `view()`.
 */
async function colourAt(page: Page, x: number, y: number): Promise<string> {
  const [left, top] = await page.evaluate(
    ([u, v]) => {
      const { scale, canvas, view } = window['__automata'].view()
      return [canvas.left + (u - view.left) * scale, canvas.top + (v - view.top) * scale]
    },
    [x, y] as const,
  )
  const shot = (await page.screenshot({ clip: { x: left ?? 0, y: top ?? 0, width: 1, height: 1 } })).toString('base64')
  return page.evaluate(async (data) => {
    const image = new Image()
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 })
    const pen = canvas.getContext('2d')
    if (!pen) return ''
    pen.drawImage(image, 0, 0, 1, 1)
    const [r = 0, g = 0, b = 0] = pen.getImageData(0, 0, 1, 1).data
    return `#${[r, g, b].map((part) => part.toString(16).padStart(2, '0')).join('')}`
  }, shot)
}

test('L2-4: a save from before the stars were things is brought in and plays on, its stars in the world and drawn', async ({
  page,
  game,
}) => {
  await open(page, game)
  await page.evaluate(() => window['__automata'].send('skip'))
  await page.evaluate(() => window['__automata'].send('continue'))
  await screenIs(page, 'saves')
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: 'Bring in a save' }).click(),
  ])
  await chooser.setFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(old) })
  await expect(page.getByRole('alert')).toHaveText('Your save is here now.')
  await page.getByRole('button', { name: /^Save 1/ }).click()
  await screenIs(page, 'play')
  await page.waitForFunction(() => window['__automata'].state().tick >= 32)
  const now = await seen(page)
  expect(now.outcome).toBeNull()
  expect(Object.keys(now.game)).not.toContain('stars')
  expect(Object.keys(now.game)).not.toContain('bodies')
  const stars = now.entities?.filter((thing) => thing.star === true) ?? []
  expect(stars).toHaveLength(oldStars.length)
  for (const star of stars) expect(star.shape2D?.color).toBe('#ffd23f')
  // Stars stand still, so the picture can be read while it plays: the first star's middle is yellow.
  const [x = 0, y = 0] = oldStars[0] ?? []
  expect(await colourAt(page, x, y)).toBe('#ffd23f')
})
