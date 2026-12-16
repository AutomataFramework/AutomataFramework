// The test game is built the ECS way, through the whole shell: stars and players are entities, the score and timer are
// in the store, systems run it and the 2d draw system draws its stars. C2, C4, C6 and C16 of the full integration spec,
// and FI-3: there is one test game, and it keeps nothing that is a thing in its store.
import type { Page } from '@playwright/test'
import { choose, expect, looksApart, open, pause, reopened, screenIs, test } from '../lib/fixture.ts'

type Thing = {
  position2D?: { x: number; y: number }
  player?: { number: number; jumping: number }
  star?: true
  shape2D?: Record<string, unknown>
}
type Seen = { tick: number; game: { score: number; seconds: number }; entities?: Thing[] }

const send = (page: Page, event: string): Promise<void> =>
  page.evaluate((name) => window['__automata'].send(name), event)
const seen = (page: Page): Promise<Seen> => page.evaluate(() => window['__automata'].state() as unknown as Seen)
const ticks = (page: Page, count: number): Promise<void> =>
  page
    .evaluate(() => window['__automata'].state().tick)
    .then((from) =>
      page.waitForFunction(([start, more]) => window['__automata'].state().tick >= start + more, [
        from,
        count,
      ] as const),
    )
    .then(() => undefined)
const square = (state: Seen): { x: number; y: number } | undefined =>
  state.entities?.find((thing) => thing.player !== undefined)?.position2D
const stars = (state: Seen): number => state.entities?.filter((thing) => thing.star === true).length ?? 0

test('FI-3: the stars and the players are entities; the store keeps only the score, the time and the episode', async ({
  page,
  game,
}) => {
  await open(page, game)
  await send(page, 'skip')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  const first = await seen(page)
  expect(Object.keys(first.game).toSorted()).toEqual(['carried', 'episode', 'score', 'seconds', 'ticksLeft'])
  const players = first.entities?.filter((thing) => thing.player !== undefined) ?? []
  expect(players).toEqual([{ player: { number: 0, jumping: 0 }, position2D: { x: 40, y: 170 } }])
  const shapes = first.entities
    ?.filter((thing) => thing.star === true)
    .map((thing) => [thing.position2D, thing.shape2D])
  expect(shapes).toEqual([
    [
      { x: 300, y: 160 },
      { kind: 'circle', width: 0, height: 0, radius: 9, color: '#ffd23f' },
    ],
    [
      { x: 420, y: 250 },
      { kind: 'circle', width: 0, height: 0, radius: 9, color: '#ffd23f' },
    ],
    [
      { x: 520, y: 90 },
      { kind: 'circle', width: 0, height: 0, radius: 9, color: '#ffd23f' },
    ],
  ])
})

test('C2: things move by a query, are saved by hand from pause, and come back after a reload with the same hash', async ({
  page,
  game,
}) => {
  await open(page, game)
  await send(page, 'skip')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  const first = await seen(page)
  expect(stars(first)).toBe(3)
  expect(square(first)).toEqual({ x: 40, y: 170 })

  // Hold a finger on the first star: the square walks to it, and catching it takes the star out of the world.
  await page.evaluate(() => window['__automata'].feed([{ down: ['pointer'], sticks: { pointer: [300, 160] } }]))
  await page.waitForFunction(() => (window['__automata'].state().game as { score: number }).score === 1)
  await page.evaluate(() => window['__automata'].feed(null))
  const moved = await seen(page)
  expect(square(moved)?.x).toBeGreaterThan(200)
  expect(stars(moved)).toBe(2)

  // Pausing saves nothing; Save, then Save 1, keeps the game as it paused.
  await pause(page)
  await screenIs(page, 'pause')
  const saved = await page.evaluate(() => window['__automata'].hash())
  const kept = await seen(page)
  await choose(page, 'Save')
  await screenIs(page, 'save')
  await send(page, 'save-slot-1')

  await page.reload()
  await reopened(page)
  await send(page, 'skip')
  await choose(page, 'Continue')
  await screenIs(page, 'saves')
  await send(page, 'slot-1')
  await screenIs(page, 'play')
  expect(await page.evaluate(() => window['__automata'].loaded)).toBe(saved)
  const loaded = await seen(page)
  expect(stars(loaded)).toBe(2)
  expect(loaded.game.score).toBe(1)
  expect(square(loaded)?.x).toBeCloseTo(square(kept)?.x ?? 0, 5)

  // It goes on from there: the ticks count on and the square still answers a finger.
  await page.evaluate(() => window['__automata'].feed([{ down: ['pointer'], sticks: { pointer: [420, 250] } }]))
  await ticks(page, 20)
  const after = await seen(page)
  expect(after.tick).toBeGreaterThan(kept.tick)
  expect(square(after)?.x).toBeGreaterThan(square(kept)?.x ?? 0)
})

test('an arrow key tapped on the menu is the menu’s: the square does not move when play starts', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'computer', 'arrow keys on a menu are a computer’s')
  await open(page, game)
  await send(page, 'skip')
  await page.getByRole('button', { name: 'New game', exact: true }).waitFor()
  // An arrow tapped on the menu (right, so it cannot cancel an up or down the menu itself takes), then New game.
  await page.keyboard.press('ArrowRight')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  await ticks(page, 10)
  expect(square(await seen(page))).toEqual({ x: 40, y: 170 })
})

test('a key pressed once play has begun, before its first tick, is the game’s; one tapped on the menu is not', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'computer', 'arrow keys and the debug window are a computer’s')
  // Held still with the debug window, so no tick runs between the menu, play beginning and the press after it.
  await open(page, game, '?debug')
  await page.waitForFunction(() => (window['__automata'].debug?.lines().length ?? 0) > 0)
  await send(page, 'skip')
  await screenIs(page, 'menu')
  // The window starts folded: a click on its bar opens it. Its place is read once it shows the menu's lines (DBG-n1).
  await page.locator('.automata-debug > button').click()
  await page.waitForFunction(() => {
    const debug = window['__automata'].debug
    return debug?.lines().includes('screen menu') === true && debug.at('Hold still') !== undefined
  })
  const hold = await page.evaluate(() => window['__automata'].debug?.at('Hold still'))
  await page.mouse.click(hold?.x ?? 0, hold?.y ?? 0)
  await page.waitForFunction(() => window['__automata'].debug?.at('Go on') !== undefined)
  await page.keyboard.press('ArrowRight')
  await send(page, 'new-game')
  await screenIs(page, 'play')
  await page.keyboard.press('ArrowDown')
  expect((await seen(page)).tick).toBe(0)
  const step = await page.evaluate(() => window['__automata'].debug?.at('Step one tick'))
  await page.mouse.click(step?.x ?? 0, step?.y ?? 0)
  await page.waitForFunction(() => window['__automata'].state().tick === 1)
  // Down, pressed in play, walks it 3 pixels; right, tapped on the menu, does not.
  expect(square(await seen(page))).toEqual({ x: 40, y: 173 })
})

test('the test game keeps the square in the picture when right, then down, is held', async ({ page, game }) => {
  await open(page, game)
  await send(page, 'skip')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  const at = async (): Promise<{ x: number; y: number } | undefined> => square(await seen(page))
  // 3 pixels a tick, from 40, 170: 230 ticks right and 70 down walk past the 640 by 360 picture, inside its 6 seconds.
  await page.evaluate(() => window['__automata'].feed([{ down: [], sticks: { move: [1, 0] } }]))
  await ticks(page, 230)
  expect((await at())?.x).toBe(624)
  await page.evaluate(() => window['__automata'].feed([{ down: [], sticks: { move: [0, 1] } }]))
  await ticks(page, 70)
  expect(await at()).toMatchObject({ x: 624, y: 344 })
})

test('C4: the HUD shows each value the frame it changes, from setKey or in place, and is not set again for nothing', async ({
  page,
  game,
}) => {
  await open(page, game)
  await send(page, 'skip')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  // Each frame, after the game's frame: the chips against the state, and how many times the HUD's values were set.
  const run = await page.evaluate(
    () =>
      new Promise<{ frames: number; wrong: string[]; sets: number; changes: number; score: number }>((done) => {
        const automata = window['__automata']
        // oxlint-disable-next-line consistent-function-scoping -- it runs inside the page, so it is written inside it
        const chip = (label: string): string =>
          document.querySelector(`.hud .chip[aria-label="${label}"] b`)?.textContent?.trim() ?? ''
        const wrong: string[] = []
        let frames = 0
        let last = ''
        let changes = 0
        const startSets = automata.hud().sets
        // Catch the first star part way through, so the score changes through setKey while the time changes in place.
        automata.feed([{ down: ['pointer'], sticks: { pointer: [300, 160] } }])
        const look = (): void => {
          const now = (automata.state() as unknown as Seen).game
          const shown = `${chip('Stars')}|${chip('Time')}`
          const truth = `${now.score}|${now.seconds}`
          if (shown !== truth) wrong.push(`frame ${frames}: showed ${shown}, the state had ${truth}`)
          if (truth !== last) changes += 1
          last = truth
          frames += 1
          // 110 frames, or fewer on a slow device: stop with four seconds left, so the level is still on for the looks.
          if (frames < 110 && now.seconds > 4) requestAnimationFrame(look)
          else {
            automata.feed(null)
            done({ frames, wrong, sets: automata.hud().sets - startSets, changes, score: now.score })
          }
        }
        requestAnimationFrame(look)
      }),
  )
  expect(run.wrong).toEqual([])
  expect(run.score).toBe(1)
  // Score went 0 to 1 and the time counted down at least once: the HUD changed with them, and only then.
  expect(run.changes).toBeGreaterThanOrEqual(3)
  expect(run.sets).toBeLessThanOrEqual(run.changes)
  // Looked at twice, two seconds apart, before the six-second level ends: the time has gone down.
  const [one, two] = await looksApart(page, 'things-hud', { first: 200, apart: 2000 })
  expect(Number(two.chips['Time'])).toBeLessThan(Number(one.chips['Time']))
})

test('C6 and C16: ?debug shows the entity count, each group’s time and each set’s time', async ({
  page,
  game,
}, info) => {
  test.skip(info.project.name !== 'computer', 'the debug window is for the person making the game, at a computer')
  await open(page, game, '?debug')
  await page.waitForFunction(() => (window['__automata'].debug?.lines().length ?? 0) > 0)
  await send(page, 'skip')
  await choose(page, 'New game')
  await screenIs(page, 'play')
  await page.waitForFunction(() => window['__automata'].debug?.lines().includes('entities 4'))
  // Every group has run once: the late group runs at the end of the first tick.
  await page.waitForFunction(() => window['__automata'].debug?.lines().some((line) => line.startsWith('time late')))
  const lines = (await page.evaluate(() => window['__automata'].debug?.lines() ?? [])).join('\n')
  expect(lines).toContain('things player 1, position2D 4, shape2D 3, star 3')
  // One line a group, in the order they run, and one short line for each of its sets under it.
  const time = String.raw`\d+\.\d\d ms`
  const set = (name: string): string => `\n  ${name} ${time}`
  expect(lines).toMatch(
    new RegExp(
      `^time start ${time}${set('spawn')}\ntime update ${time}${set('music')}${set('move')}${set('catch stars')}` +
        `${set('clock')}\ntime late ${time}${set('end')}\ntime draw ${time}${set('draw things 2D')}${set('draw players')}$`,
      'm',
    ),
  )
  // The game's own named timer has its own line, after the systems' times.
  expect(lines).toMatch(new RegExp(`\ntimer count down ${time}$`))
  // Catching a star takes one entity out, and the count follows.
  await page.evaluate(() => window['__automata'].feed([{ down: ['pointer'], sticks: { pointer: [300, 160] } }]))
  await page.waitForFunction(() => window['__automata'].debug?.lines().includes('entities 3'))
})
