import { test, expect } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { bundle } from '../../../../tests/lib/bundle.ts'

test('a held skip cannot answer a protected question before or after loading', async ({ page }) => {
  const code = await bundle(fileURLToPath(new URL('./crossing.ts', import.meta.url)))
  await page.addScriptTag({ type: 'module', content: code + '\nwindow.crossing = await crossing()' })
  await page.waitForFunction(() => !!window.crossing)
  const update = (now: number) => page.evaluate((time) => window.crossing.update(time), now)
  expect(await update(0)).toBe('hint')
  await page.keyboard.down('Space')
  expect(await update(1)).toBe('holding')
  await page.evaluate(() => window.crossing.advance())
  expect(await update(1100)).toBe('hidden')
  const question = { words: 'Which way?', path: ['ask', 'pick'] }
  expect(await page.evaluate(() => window.crossing.current())).toEqual(question)
  const replay = await page.evaluate(() => {
    const game = window.crossing
    const saved = game.save()
    const first = game.answer()
    const loaded = game.load(saved)
    const current = game.current()
    return { current, loaded, same: first === game.answer() }
  })
  expect(replay).toEqual({ current: question, loaded: true, same: true })
  await page.keyboard.up('Space')
  expect(await update(1200)).toBe('hint')
  await page.keyboard.down('Space')
  expect(await update(1300)).toBe('holding')
  expect(await update(2400)).toBe('sent')
  expect(await page.evaluate(() => window.crossing.current().path)).toBeUndefined()
})
