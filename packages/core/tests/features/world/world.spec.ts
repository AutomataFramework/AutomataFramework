// Criterion 6 in Chromium: a world game replays to the same hash there, and to the very hash Node gives.
import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('./replays.ts', import.meta.url))
const bundle = (): string =>
  execFileSync('bun', ['build', entry, '--target=browser', '--format=esm'], { encoding: 'utf8', maxBuffer: 1 << 26 })
const inNode = (seed: number): unknown =>
  JSON.parse(
    execFileSync(
      'bun',
      ['-e', `const m = await import(${JSON.stringify(entry)}); console.log(JSON.stringify(m.replays(${seed})))`],
      {
        encoding: 'utf8',
      },
    ),
  )

test('a game with 200 entities replays to the same hash ten times in Chromium, the same hash as in Node', async ({
  page,
}) => {
  const code = bundle()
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
