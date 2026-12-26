import { test, expect } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { bundle } from '../../../../../tests/lib/bundle.ts'

test('video mixdown renders a pool through the saved sliders and custom bus chain', async ({ page }) => {
  const body = await bundle(fileURLToPath(new URL('../../../src/sound/mixdown.ts', import.meta.url)))
  await page.route('http://mix.test/', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Mix</title>' }),
  )
  await page.route('http://mix.test/audio.js', (route) => route.fulfill({ contentType: 'text/javascript', body }))
  await page.goto('http://mix.test/')
  const samples = await page.evaluate(async () => {
    const { mixDown, soundPlan, sampleRate } = await import('/audio.js' as string)
    const levels = { master: 0.5, effects: 0.5, music: 1, background: 1 }
    const files = {
      definitions: [
        {
          id: 'feet',
          bus: 'steps',
          source: {
            type: 'randomizer',
            pool: [
              { id: 'one', sound: 'sand' },
              { id: 'two', sound: 'rock' },
            ],
          },
        },
        { id: 'sand', gain: 0.5 },
        { id: 'rock' },
      ],
      layout: {
        buses: [
          { id: 'steps', to: 'floor', setting: 'effects' },
          { id: 'floor', gain: 0.5, to: 'master' },
          { id: 'master', setting: 'master' },
        ],
      },
    }
    const sample = new AudioBuffer({ length: 400, sampleRate, numberOfChannels: 1 })
    sample.getChannelData(0).fill(1)
    const ask = { id: 'feet', options: {} }
    const plan = soundPlan([[ask], [ask]], levels, undefined, files)
    const mixed = await mixDown(plan, (id: string) => (id === 'feet' ? undefined : sample), 2, files, levels)
    const data = mixed.getChannelData(0)
    return [data[0], data[800]].toSorted()
  })
  expect(samples).toEqual([0.0625, 0.125])
})
