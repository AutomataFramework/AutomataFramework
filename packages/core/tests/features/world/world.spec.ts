// Criterion 6 in Chromium: a world game replays to the same hash there, and to the very hash Node gives.
import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { bundle } from '../../../../../tests/lib/bundle.ts'
import { replays as inNode } from './replays.ts'

const entry = fileURLToPath(new URL('./replays.ts', import.meta.url))

test('a game with 200 entities replays to the same hash ten times in Chromium, the same hash as in Node', async ({
  page,
}) => {
  const code = await bundle(entry)
  await page.route('http://world.test/**', (route) =>
    route.request().url().endsWith('/replays.js')
      ? route.fulfill({ contentType: 'text/javascript', body: code })
      : route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>world</title>' }),
  )
  await page.goto('http://world.test/')
  const seeds = [1, 7, 31]
  const inBrowser = await page.evaluate(async (all) => {
    const { replays } = await import(`${'/replays.js'}`)
    return all.map((seed: number) => replays(seed) as { recorded: string; replayed: string[] })
  }, seeds)
  for (const [index, seed] of seeds.entries()) {
    const browser = inBrowser[index]
    expect(browser?.replayed).toEqual(Array(10).fill(browser?.recorded))
    expect(browser).toEqual(inNode(seed))
  }
})
