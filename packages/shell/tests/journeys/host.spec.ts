import { expect, open, screenIs, test } from '../lib/fixture.ts'

test('browser host conforms and a memory game recovers a lost device without restarting', async ({ page, game }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }))
  await open(page, game, '?memory')
  await expect(page.locator('.automata-safe')).toHaveCSS('right', '16px')
  const platform = () =>
    page.evaluate(async () => {
      const state = Reflect.get(window, 'platformState') as () => Promise<{
        calls: string[]
        save: string
        settings: string
      }>
      const api = window['__automata']
      return { ...(await state()), tick: api.state().tick, hash: api.hash(), quality: api.graphics().level }
    })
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
  const before = await platform()
  expect(before.calls.slice(0, 5)).toEqual(['open test-game', 'build en', 'renderer', 'simulation key', 'ready'])
  expect(before.save).toBeTruthy()
  expect(before.quality).toBe(1)
  await page.evaluate(() => {
    for (const canvas of document.querySelectorAll('canvas')) {
      const loss = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')
      if (!loss) continue
      loss.loseContext()
      return
    }
    throw Error('No WebGL device')
  })
  await expect.poll(platform).toEqual({ ...before, calls: [...before.calls, 'renderer'] })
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
  await page.waitForFunction((tick) => window['__automata'].state().tick > tick, before.tick)
})
