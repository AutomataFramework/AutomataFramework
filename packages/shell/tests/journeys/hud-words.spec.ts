import { changeFile, expect, frames, framed, open, screenIs, test } from '../lib/fixture.ts'
import { contrast as measureContrast } from '../lib/audit/contrast.ts'
import { send } from '../lib/game-pieces.ts'
import { gapBetween } from '../../src/touch-layout/places.ts'

const goal = {
  type: 'text',
  as: 'words',
  shows: 'game.goal',
  where: 'top-left',
  label: 'goal',
  choices: ['baker', 'loaves', 'bread', 'delivery'],
}
const score = { type: 'text', shows: 'game.score', where: 'top-left', label: 'stars', icon: 'star' }
async function game(built: string, items: unknown[], bar = false) {
  const copy = await framed(built, bar ? { topBar: {} } : {})
  changeFile(copy.dir, 'screens/hud.json', (file) => ({ ...file, items }))
  changeFile(copy.dir, 'content/level.json', (file) => ({ ...file, seconds: 300 }))
  return copy
}

test('G15 G16 G19 G21: the HUD and title change language without changing the state hash', async ({ page, served }) => {
  const copy = await game(
    served.built,
    [goal, { ...goal, shows: 'game.order', gaps: { count: 'game.loaves' }, icon: 'flag' }, score],
    true,
  )
  try {
    await open(page, copy.url, '?task=baker')
    const hud = page.locator('.hud')
    await expect(hud.getByRole('group', { name: 'Goal: Help the baker' })).toBeVisible()
    const snapshot = await hud.ariaSnapshot()
    expect(snapshot).toContain('group "Goal: Bring 12,500 loaves"')
    expect(snapshot).toContain('group "Stars: 0"')
    expect(snapshot).not.toContain('img')
    const title = page.locator('.automata-top-bar h1')
    await expect(title).toHaveText('Test Game')
    await send(page, 'pause')
    await screenIs(page, 'pause')
    const hash = () => page.evaluate(() => window['__automata'].hash())
    const before = await hash()
    await send(page, 'settings')
    await send(page, 'language')
    await page.getByRole('radio', { name: 'Español', exact: true }).dispatchEvent('click')
    await page.locator('.automata-shell .modal [role="dialog"] button.primary').dispatchEvent('click')
    await expect(title).toHaveText('Juego de prueba')
    expect(await hash()).toBe(before)
    await send(page, 'back')
    await send(page, 'back')
    await send(page, 'back')
    await expect(hud.getByRole('group', { name: 'Meta: Ayuda al panadero' })).toBeVisible()
    await expect(hud.getByRole('group', { name: 'Meta: Trae 12.500 panes' })).toHaveText('Trae 12.500 panes')
  } finally {
    await copy.close()
  }
})

test('G17 G19: a goal appears, changes once and widens beside the score', async ({ page, served }) => {
  const copy = await game(served.built, [
    { ...score, where: 'bottom-left' },
    { ...goal, icon: 'flag', where: 'bottom-left' },
  ])
  // The goal appears at tick 30. Start on the menu, so that no tick runs before the clock is paused.
  changeFile(copy.dir, 'automata.json', (file) => ({ ...file, start: 'menu' }))
  try {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await open(page, copy.url, '?task=changing')
    await page.clock.pauseAt(new Date('2026-01-01T00:05:00Z'))
    await send(page, 'new-game')
    await page.clock.runFor(80)
    await page.addStyleTag({ content: '.hud .slot.bottom-left {width: 260px !important}' })
    const status = page.locator('.hud [role=status]')
    const chip = page.locator('.words-chip')
    await expect(chip).toHaveCount(0)
    const top = async () => (await page.locator('.chip.text').first().boundingBox())!.y
    const initial = await top()
    const searches = () => page.evaluate(() => window['__automata'].view().searches)
    const initialSearches = await searches()
    await page.clock.runFor(700)
    await expect(status).toHaveText('Goal: Buy bread')
    expect(await top()).toBeLessThan(initial)
    await expect.poll(searches).toBeGreaterThan(initialSearches)
    const before = await searches()
    const width = (await chip.boundingBox())!.width
    await status.evaluate((element) => {
      const changes: string[] = []
      Object.assign(window, { changes })
      new MutationObserver(() => changes.push(element.textContent ?? '')).observe(element, {
        subtree: true,
        characterData: true,
        childList: true,
      })
    })
    await page.clock.runFor(1200)
    await expect.poll(searches).toBeGreaterThan(before)
    expect((await chip.boundingBox())!.width).toBeGreaterThan(width)
    expect(await page.evaluate(() => Reflect.get(window, 'changes'))).toEqual(['Goal: Help the baker'])
  } finally {
    await copy.close()
  }
})

test('G15: an unexpected message shows its name and warns once', async ({ page, served }) => {
  const copy = await game(served.built, [{ ...goal, gaps: { seconds: 'game.seconds' } }])
  const warnings: string[] = []
  page.on('console', (entry) => {
    if (entry.type() === 'warning' && entry.text().includes('outside choices')) warnings.push(entry.text())
  })
  try {
    await open(page, copy.url, '?task=unwritten')
    await expect(page.locator('.words-chip b')).toHaveText('unwritten')
    await page.waitForFunction(() => window['__automata'].state().tick > 65)
    expect(warnings).toEqual(['HUD: "unwritten" at game.goal is outside choices.'])
  } finally {
    await copy.close()
  }
})

for (const contrast of [0, 1, 2])
  for (const palette of [0, 1, 2, 3])
    test(`G20: Spanish goal clears Pause at contrast ${contrast} palette ${palette}`, async ({
      page,
      served,
    }, info) => {
      const copy = await game(served.built, [score, { ...goal, icon: 'flag' }])
      try {
        await page.addInitScript(
          (settings) => localStorage.setItem('automata:test-game:settings', JSON.stringify(settings)),
          { contrast, palette, language: 'es', languagePicked: true, textSize: 2, readableFont: true },
        )
        await page.setViewportSize({ width: 640, height: 212 })
        await open(page, copy.url, '?task=delivery')
        const chip = page.locator('.words-chip')
        const instruction = 'Lleva el pan al mercado del pueblo'
        await expect(chip).toHaveText(instruction)
        await page.evaluate(() => document.fonts.ready.then(() => true))
        async function check(width: number, height: number) {
          await page.setViewportSize({ width, height })
          await frames(page, 5)
          const { box, others, clipped, font } = await chip.evaluate((element) => {
            const value = element.querySelector('b')!
            const range = document.createRange()
            range.selectNodeContents(value)
            const lines = new Set([...range.getClientRects()].map((rect) => rect.top))
            return {
              box: element.getBoundingClientRect().toJSON(),
              others: [...document.querySelectorAll('.hud .chip, [data-part=stats]')]
                .filter((node) => node !== element)
                .map((node) => node.getBoundingClientRect().toJSON()),
              clipped:
                lines.size !== 2 ||
                value.scrollHeight > value.clientHeight ||
                value.scrollWidth > value.clientWidth ||
                element.scrollWidth > element.clientWidth,
              font: getComputedStyle(value).fontFamily,
            }
          })
          expect(font).toMatch(/OpenDyslexic/i)
          expect(clipped).toBe(false)
          const stats = (await page.locator('[data-part=stats]').boundingBox())!
          expect(stats.height).toBeCloseTo(31.4, 1)
          expect(box.top).toBeGreaterThanOrEqual(0)
          expect(box.bottom).toBeLessThanOrEqual(height)
          expect(box.left).toBeGreaterThanOrEqual(0)
          expect(box.right).toBeLessThanOrEqual(width)
          for (const other of others) expect(gapBetween(box, other)).toBeGreaterThanOrEqual(7.99)
          const { runs } = await measureContrast(page)
          const goalText = runs.filter((run) => run.text === instruction)
          expect(goalText).toHaveLength(1)
          expect(goalText[0]!.ratio).toBeGreaterThanOrEqual(4.5)
          await page.screenshot({ path: info.outputPath(`goal-${height}.png`) })
        }
        await check(640, 212)
        await check(640, 183)
        await check(360, 640)
      } finally {
        await copy.close()
      }
    })
