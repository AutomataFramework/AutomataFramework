import { changeFile, expect, frames, open, ownCopy, screenIs, test } from '../lib/fixture.ts'
import { send } from '../lib/game-pieces.ts'

for (const language of ['en', 'es'])
  for (const textSize of [0, 2])
    for (const hudMode of [0, 1])
      test(`H11 H13 H14: peek keeps the HUD box and name ${language} size ${textSize} mode ${hudMode}`, async ({
        page,
        served,
      }, info) => {
        const copy = await ownCopy(served.built)
        const score = {
          type: 'text',
          shows: 'game.score',
          label: 'stars',
          where: 'top-left',
          show: { on: ['change'], for: 0.5 },
        }
        changeFile(copy.dir, 'screens/hud.json', (file) => ({
          ...file,
          items: [score, { type: 'bar', shows: 'game.seconds', label: 'time', where: 'top', of: 100 }],
        }))
        changeFile(copy.dir, 'content/level.json', (file) => ({ ...file, seconds: 300 }))
        try {
          await page.addInitScript(
            (kept) => localStorage.setItem('automata:test-game:settings', JSON.stringify(kept)),
            { language, languagePicked: true, textSize, hudMode, motion: 2 },
          )
          await open(page, copy.url)
          await send(page, 'skip')
          await send(page, 'new-game')
          await screenIs(page, 'play')
          await page.evaluate(() => document.fonts.ready.then(() => true))
          await frames(page, 6)
          const chip = page.locator('.hud .chip.text')
          const geometry = () =>
            page.evaluate(() => {
              const { uncovered, searches } = window['__automata'].view()
              return { uncovered, searches }
            })
          await expect(chip).toHaveCSS('opacity', String(hudMode))
          await expect(page.locator('[data-part=stats]')).toHaveCSS('opacity', String(hudMode))
          const name = await chip.getAttribute('aria-label')
          expect(name).toBeTruthy()
          const box = await chip.boundingBox()
          expect(box?.width).toBeGreaterThan(0)
          if (!hudMode) await expect(chip).toHaveCSS('pointer-events', 'none')
          const before = await geometry()
          await page.evaluate(() => window['__automata'].feedRuns([[1, [{ down: ['peek'], sticks: {} }]]]))
          await expect(chip).toHaveCSS('opacity', '1')
          await expect(page.locator('[data-part=stats]')).toHaveCSS('opacity', '1')
          await expect(chip).toHaveAccessibleName(name!)
          expect(await chip.boundingBox()).toEqual(box)
          expect(await geometry()).toEqual(before)
          await page.screenshot({ path: info.outputPath('peek.png') })
          if (!hudMode) {
            await expect(chip).toHaveCSS('opacity', '0')
            expect(await geometry()).toEqual(before)
            await send(page, 'pause')
            await screenIs(page, 'pause')
            await send(page, 'resume')
            await expect(chip).toHaveCSS('opacity', '1')
          }
        } finally {
          await copy.close()
        }
      })

test('H5 H13 H15: twenty fades leave the same uncovered rectangle across 600 frames', async ({ page, served }) => {
  const copy = await ownCopy(served.built)
  const show = { on: ['change'], for: 0.5 }
  changeFile(copy.dir, 'screens/hud.json', (file) => ({
    ...file,
    items: [
      { type: 'bar', shows: 'game.health', label: 'time', where: 'top', of: 100 },
      { type: 'text', shows: 'game.score', label: 'stars', where: 'top-left', show },
      { type: 'text', as: 'words', shows: 'game.goal', label: 'goal', where: 'bottom-left', show },
    ],
  }))
  changeFile(copy.dir, 'content/level.json', (file) => ({ ...file, seconds: 300 }))
  try {
    await open(page, copy.url, '?feedback&task=baker')
    await send(page, 'skip')
    await send(page, 'new-game')
    await screenIs(page, 'play')
    await page.evaluate(() => document.fonts.ready.then(() => true))
    await frames(page, 10)
    const bar = page.getByRole('meter')
    await expect(bar).toHaveCSS('opacity', '0')
    await page.evaluate(() => {
      Object.assign(window, { testHealth: 25 })
    })
    await expect(bar).toHaveCSS('opacity', '1')
    await expect(bar).toHaveAttribute('aria-valuenow', '0.25')
    const result = await page.evaluate(() => {
      const api = window['__automata']
      const chip = document.querySelector<HTMLElement>('.hud .chip.text')!
      const geometry = () => {
        const { searches, uncovered } = api.view()
        return JSON.stringify({ searches, uncovered })
      }
      const before = geometry()
      let visible = false
      let changes = 0
      let samples = 0
      const runs: [number, { down: string[]; sticks: Record<string, never> }[]][] = []
      for (let index = 0; index < 20; index++)
        runs.push([1, [{ down: ['peek'], sticks: {} }]], [59, [{ down: [], sticks: {} }]])
      api.feedRuns(runs)
      const first = api.state().tick
      return new Promise<{ changes: number; samples: number; stable: boolean }>((resolve) => {
        const sample = () => {
          const shown = Number(chip.style.opacity) > 0
          if (shown !== visible) changes++
          visible = shown
          samples++
          const stable = before === geometry()
          if (!stable || (api.state().tick - first >= 1200 && samples >= 600)) resolve({ changes, samples, stable })
          else requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
      })
    })
    expect(result.stable).toBe(true)
    expect(result.samples).toBeGreaterThanOrEqual(600)
    expect(result.changes).toBe(40)
  } finally {
    await copy.close()
  }
})

test('H10 H13: changing HUD mode keeps the same play area and survives reload', async ({ page, served }) => {
  const copy = await ownCopy(served.built)
  changeFile(copy.dir, 'screens/settings.json', (file) => ({
    ...file,
    items: [
      {
        type: 'steps',
        id: 'hud-mode',
        label: 'hudMode',
        setting: 'hudMode',
        levels: ['hudModeDynamic', 'hudModeAlways'],
      },
    ],
  }))
  changeFile(copy.dir, 'screens/hud.json', (file) => ({
    ...file,
    items: [
      { type: 'text', shows: 'game.score', label: 'stars', where: 'top-left', show: { on: ['change'], for: 0.5 } },
    ],
  }))
  changeFile(copy.dir, 'content/level.json', (file) => ({ ...file, seconds: 300 }))
  try {
    const play = async () => {
      await open(page, copy.url)
      await send(page, 'skip')
      await send(page, 'new-game')
      await screenIs(page, 'play')
      await frames(page, 12)
    }
    const chip = page.locator('.hud .chip.text')
    await play()
    await expect(chip).toHaveCSS('opacity', '0')
    const geometry = () =>
      page.evaluate(() => {
        const { searches, uncovered } = window['__automata'].view()
        return { searches, uncovered }
      })
    const before = await geometry()
    await send(page, 'pause')
    await send(page, 'settings')
    await screenIs(page, 'settings')
    await page.getByRole('button', { name: 'HUD mode: More' }).click()
    await expect(page.getByText('Always on', { exact: true })).toBeVisible()
    await send(page, 'back')
    await send(page, 'resume')
    await screenIs(page, 'play')
    await frames(page, 12)
    expect(await geometry()).toEqual(before)
    await play()
    await expect(chip).toHaveCSS('opacity', '1')
  } finally {
    await copy.close()
  }
})
