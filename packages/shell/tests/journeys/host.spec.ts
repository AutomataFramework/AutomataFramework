import { expect, open, screenIs, test } from '../lib/fixture.ts'

test('browser host conforms and a memory game recovers a lost device without restarting', async ({ page, game }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  await open(page, game, '?memory')
  await expect(page.locator('.automata-safe')).toHaveCSS('right', '16px')
  const platform = (loss: 'none' | 'paused' | 'pause-now' = 'none') =>
    page.evaluate(async (when) => {
      const state = Reflect.get(window, 'platformState') as () => Promise<{
        calls: string[]
        save: string
        settings: string
      }>
      const api = window['__automata']
      const snapshot = await state()
      if (when === 'pause-now') api.send('pause')
      const before = {
        ...snapshot,
        calls: [...snapshot.calls],
        tick: api.state().tick,
        hash: api.hash(),
        quality: api.graphics().level,
      }
      if (when === 'none') return before
      for (const canvas of document.querySelectorAll('canvas')) {
        const device = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')
        if (!device) continue
        device.loseContext()
        return before
      }
      throw Error('No WebGL device')
    }, loss)
  const send = (event: string) => page.evaluate((name) => window['__automata'].send(name), event)
  await send('skip')
  await screenIs(page, 'menu')
  await send('new-game')
  await page.waitForFunction(() => window['__automata'].state().tick > 3)
  await send('pause')
  await send('save')
  await send('save-slot-1')
  await expect(page.getByRole('alert')).toHaveText('Saved')
  await send('back')
  await screenIs(page, 'pause')
  const before = await platform('paused')
  expect(before.calls.slice(0, 5)).toEqual(['open test-game', 'build en', 'renderer', 'simulation key', 'ready'])
  expect(before.save).toBeTruthy()
  expect(before.quality).toBe(1)
  async function resumeAfterLoss(snapshot: typeof before) {
    await expect.poll(() => platform()).toEqual({ ...snapshot, calls: [...snapshot.calls, 'renderer'] })
    await screenIs(page, 'pause')
    const resume = page.getByRole('button', { name: 'Resume' })
    await expect(resume).toBeVisible()
    await expect
      .poll(() =>
        resume.evaluate((button) => {
          const { left, top, width, height } = button.getBoundingClientRect()
          return document.elementFromPoint(left + width / 2, top + height / 2)?.closest('button') === button
        }),
      )
      .toBe(true)
    await resume.click()
    await page.waitForFunction((tick) => window['__automata'].state().tick > tick, snapshot.tick)
    await expect(page.getByText('Something went wrong')).toHaveCount(0)
    expect(errors).toEqual([])
  }
  await resumeAfterLoss(before)
  await resumeAfterLoss(await platform('pause-now'))
  await resumeAfterLoss(await platform('pause-now'))
})

test('the browser follows changes to the page safe area after a resize', async ({ page, game }) => {
  await open(page, game)
  const safe = page.locator('.automata-safe').first()
  await page.addStyleTag({ content: ':root { --automata-safe-right: 24px }' })
  await expect(safe).toHaveCSS('right', '24px')
  await page.evaluate(() => window.dispatchEvent(new Event('resize')))
  await page.addStyleTag({ content: ':root { --automata-safe-right: 12px }' })
  await expect(safe).toHaveCSS('right', '12px')
})
