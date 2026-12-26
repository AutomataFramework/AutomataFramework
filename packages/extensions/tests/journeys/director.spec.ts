import { readFileSync } from 'node:fs'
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

const file = (name: string) =>
  JSON.parse(readFileSync(new URL('../../../../docs/examples/' + name + '.json', import.meta.url), 'utf8'))
test('the river mission returns home with the same hash after loading in Chromium', async ({ page }) => {
  const code = await bundle(fileURLToPath(new URL('./story.ts', import.meta.url)))
  const files = {
    director: file('director'),
    worldState: file('worldState'),
    missions: [file('mission')],
    sequences: [file('sequence')],
  }
  await page.addScriptTag({
    type: 'module',
    content: code + '\nwindow.result = await story(' + JSON.stringify(files) + ')',
  })
  const result = await (
    await page.waitForFunction(
      () => (window as Window & { result?: Awaited<ReturnType<typeof import('./story.ts').story>> }).result,
    )
  ).jsonValue()
  if (!result) throw Error('The mission did not finish.')
  expect(result.first).toBe('river')
  expect(result.played.phase).toBe('home')
  expect(result.loaded).toEqual(result.played)
})

test('a director sequence crossfades layers and resumes the previous music state at its audio offset', async ({
  page,
}) => {
  const code = await bundle(fileURLToPath(new URL('./music.ts', import.meta.url)))
  await page.addScriptTag({
    type: 'module',
    content: code + '\nwindow.score = await playScore(' + JSON.stringify(file('music')) + ')',
  })
  await page.mouse.click(5, 5)
  const result = await (
    await page.waitForFunction(
      () => (window as Window & { score?: Awaited<ReturnType<typeof import('./music.ts').playScore>> }).score,
    )
  ).jsonValue()
  if (!result) throw Error('The score did not finish.')
  expect(result.middle.map(({ id }) => id)).toEqual(['crossing', 'home'])
  for (const { level } of result.middle) {
    expect(level).toBeGreaterThan(0)
    expect(level).toBeLessThan(1)
  }
  expect(result.end).toEqual([{ id: 'crossing', level: 1 }])
  expect(result.offset).toBeCloseTo(result.elapsed, 1)
})
