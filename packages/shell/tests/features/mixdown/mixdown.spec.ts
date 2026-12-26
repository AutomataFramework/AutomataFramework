import { newAudioBusLayout } from '@automataframework/core'
import { test, expect } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { bundle } from '../../../../../tests/lib/bundle.ts'

test.beforeEach(async ({ page }) => {
  const body = await bundle(fileURLToPath(new URL('../../../src/sound/mixdown.ts', import.meta.url)))
  await page.route('http://mix.test/', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Mix</title>' }),
  )
  await page.route('http://mix.test/audio.js', (route) => route.fulfill({ contentType: 'text/javascript', body }))
  await page.goto('http://mix.test/')
})

test('video mixdown renders a pool through the saved sliders and custom bus chain', async ({ page }) => {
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

test('video mixdown respects the background slider and explicit track buses', async ({ page }) => {
  const samples = await page.evaluate(async (layout) => {
    const { mixDown, soundPlan, sampleRate } = await import('/audio.js' as string)
    const sample = new AudioBuffer({ length: 800, sampleRate, numberOfChannels: 1 })
    sample.getChannelData(0).fill(1)
    async function render(background: number, bus?: string) {
      const levels = { master: 1, effects: 0.5, music: 1, background }
      const files = { layout, definitions: [{ id: 'wind', bus }] }
      const ask = { track: 'background', id: 'wind', options: { fadeSeconds: 0 } }
      const plan = soundPlan([[ask]], levels, undefined, files)
      const mixed = await mixDown(plan, () => sample, 1, files, levels)
      return mixed.getChannelData(0)[0]
    }
    return Promise.all([render(0), render(0.25), render(0, 'voice')])
  }, newAudioBusLayout())
  expect(samples).toEqual([0, 0.25, 0.5])
})

test('replay changes interactive and music clips on the same bar and plays each cue once', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { mixDown, soundPlan, sampleRate } = await import('/audio.js' as string)
    const levels = { master: 1, effects: 1, music: 1, background: 1 }
    const clips = [
      { id: 'one', sound: 'wind' },
      { id: 'two', sound: 'rain' },
    ]
    const timing = {
      tempo: { beatsPerMinute: 120, beatsPerBar: 2 },
      transitions: [{ id: 'switch', from: '*', to: 'two', at: 'bar', fadeBeats: 0, stinger: 'cue' }],
    }
    const files = { definitions: [{ id: 'score', source: { type: 'interactive', start: 'one', clips, ...timing } }] }
    function buffer(id: string) {
      const audio = new AudioBuffer({ numberOfChannels: 1, length: id === 'cue' ? 16 : sampleRate, sampleRate })
      audio.getChannelData(0).fill(id === 'cue' ? 0.25 : id === 'wind' ? 0.125 : 0.5)
      return audio
    }
    const asks = Array.from({ length: 75 }, (_, tick) => {
      const clip = clips[tick ? 1 : 0]!
      return [
        { id: 'score', options: { clip: clip.id } },
        { track: 'music', id: clip.id, options: { ...timing, layers: [{ sound: clip.sound, gain: 1 }] } },
      ]
    })
    const data = (
      await mixDown(soundPlan(asks, levels, undefined, files), buffer, asks.length, files, levels)
    ).getChannelData(0)
    return [
      data.findIndex((value: number) => value !== 0.25),
      data.filter((value: number) => value === 1.5).length,
      data.at(-1),
    ]
  })
  expect(result).toEqual([48000, 16, 1])
})
