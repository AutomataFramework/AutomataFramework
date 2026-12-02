// Criterion 10 in the browser: the physics world is part of what the page reports, what a save holds and what a load
// brings back, in the shell and with no shell (review I1: these once ran outside the game's own context and saw none).
import { expect, open, test, ticks } from '../lib/fixture.ts'

type Page = { send(event: string): void; hash(): string; loaded: string | null; state(): { physics?: unknown } }
declare global {
  type SavesWindow = { ['__automata']: Page }
}

test('the shell saves the physics world on pause and a load brings it back', async ({ page, game }) => {
  await open(page, game)
  await ticks(page, 10)
  expect(await page.evaluate(() => (window as unknown as SavesWindow)['__automata'].state().physics ?? null)).not.toBe(
    null,
  )

  await page.evaluate(() => (window as unknown as SavesWindow)['__automata'].send('pause'))
  await page.waitForFunction(() => (window as unknown as BlockoutWindow)['__automata'].screen?.() === 'pause')
  const saved = await page.evaluate(() => (window as unknown as SavesWindow)['__automata'].hash())
  const slots = await page.evaluate(() =>
    Object.keys(localStorage)
      .filter((key) => key.includes(':save:'))
      .map((key) => (JSON.parse(localStorage.getItem(key) ?? '{}') as { state?: { physics?: unknown } }).state ?? {}),
  )
  expect(slots.length).toBeGreaterThan(0)
  for (const slot of slots) expect(slot.physics ?? null).not.toBeNull()

  await page.reload()
  await page.waitForFunction(() => (window as unknown as BlockoutWindow)['__automata']?.ready === true)
  await page.evaluate(() => (window as unknown as SavesWindow)['__automata'].send('continue'))
  await page.waitForFunction(() => (window as unknown as SavesWindow)['__automata'].loaded !== null)
  expect(await page.evaluate(() => (window as unknown as SavesWindow)['__automata'].loaded)).toBe(saved)
})

test('a game with no shell reports its physics world too', async ({ page, game }) => {
  await open(page, game, 'bare.html')
  await page.waitForFunction(() => typeof (window as unknown as BlockoutWindow).runBlockout === 'function')
  await page.evaluate(() => void (window as unknown as BlockoutWindow).runBlockout?.())
  await page.waitForFunction(() => (window as unknown as BlockoutWindow)['__automata']?.ready === true)
  await ticks(page, 5)
  expect(await page.evaluate(() => (window as unknown as SavesWindow)['__automata'].state().physics ?? null)).not.toBe(
    null,
  )
})
