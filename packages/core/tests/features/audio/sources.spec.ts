import { newAudioBusLayout } from '@automataframework/core'
import { expect, test } from '@playwright/test'
import { openCorePage } from '../../lib/browser-page.ts'

test.beforeEach(async ({ page }) => openCorePage(page))

test('the original four buses keep their samples and a voice follows every gain and slider to master', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const { createAudio } = await import('/core.js' as string)
    const layout = {
      format: 1,
      kind: 'audioBusLayout',
      id: 'audio',
      buses: [
        { id: 'voice', label: 'Voice', to: 'dialogue', gain: 0.5, setting: 'effects' },
        { id: 'master', label: 'Master', gain: 0.5, setting: 'master' },
        { id: 'dialogue', label: 'Dialogue', to: 'master', gain: 0.5, setting: 'music' },
      ],
    }
    const render = async (custom: boolean) => {
      const context = new OfflineAudioContext(1, 800, 8000)
      const mixer = createAudio(custom ? layout : undefined, context)
      mixer.settings({ master: 0.5, effects: 0.5, music: 0.25, background: 1 })
      await mixer.define({
        format: 1,
        kind: 'sound',
        id: 'line',
        bus: custom ? 'voice' : 'effects',
        pitchSpread: 0,
        voice: { wave: 'sine', hertz: { from: 400, to: 400 }, seconds: { attack: 0, hold: 0.1, release: 0 } },
      })
      mixer.play('line')
      const samples = mixer.buffer('line')
      const reference = new OfflineAudioContext(1, 800, 8000)
      const node = new AudioBufferSourceNode(reference, { buffer: samples })
      const master = new GainNode(reference, { gain: 0.5 })
      master.connect(reference.destination)
      const children = [0.25, 0.5, 1].map((gain) => new GainNode(reference, { gain }))
      for (const child of children) child.connect(master)
      node.connect(children[1]!)
      node.start()
      const before = (await reference.startRendering()).getChannelData(0)
      const after = (await context.startRendering()).getChannelData(0)
      return before.some(Boolean) && after.every((sample, index) => sample === before[index]! * (custom ? 0.03125 : 1))
    }
    return Promise.all([render(false), render(true)])
  })
  expect(result).toEqual([true, true])
})

test('four weighted footsteps replay with identical pitch and gain across batched ticks and leave the hash alone', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const { createAudio, createEngine, createSimulation, playSound, step, hashState } = await import(
      '/core.js' as string
    )
    const { plan, content } = await createEngine().build()
    const run = async (batch: boolean) => {
      const simulation = createSimulation(plan, content, { players: 1, seed: 42 })
      const context = new OfflineAudioContext(1, 800, 8000)
      const audio = createAudio(undefined, context)
      const rates: number[] = []
      const make = context.createBufferSource.bind(context)
      context.createBufferSource = () => {
        const node = make()
        const start = node.start.bind(node)
        node.start = (at) => {
          rates.push(node.playbackRate.value)
          start(at)
        }
        return node
      }
      const base = { format: 1, kind: 'sound' }
      const pool = ['rock', 'sand', 'wood', 'snow'].map((id, index) => ({ id, sound: id, weight: index ? 1 : 20 }))
      await Promise.all(
        pool.map(({ id }) =>
          audio.define({
            ...base,
            id,
            voice: { wave: 'triangle', hertz: { from: 400, to: 400 }, seconds: { attack: 0, hold: 0.02, release: 0 } },
          }),
        ),
      )
      await audio.define({
        ...base,
        id: 'steps',
        source: { type: 'randomizer', pool, pitchSpread: 0.2, gainSpread: 0.3 },
      })
      const heard: { id: string; gain: number }[] = []
      for (let index = 0; index < 120; index++) {
        step(simulation, [])
        const before = hashState(simulation)
        playSound(simulation, 'steps', { position2D: { x: 0, y: 0 }, mark: 'foot' })
        if (!batch || index % 8 === 7) heard.push(...audio.playQueued(simulation))
        if (hashState(simulation) !== before) throw Error('Audio changed the state hash')
      }
      return { heard, rates }
    }
    const first = await run(false)
    const replay = await run(true)
    const ids = first.heard.map(({ id }) => id)
    return {
      same: JSON.stringify(first) === JSON.stringify(replay),
      distinct: new Set(ids).size,
      neverRepeats: ids.every((id, index) => id !== ids[index - 1]),
      rocks: ids.filter((id) => id === 'rock').length,
      pitch: new Set(first.rates).size,
      spread:
        first.rates.every((rate) => rate >= 0.8 && rate <= 1.2) &&
        first.heard.every(({ gain }) => gain >= 0.7 && gain <= 1.3),
      gains: new Set(first.heard.map(({ gain }) => gain)).size,
    }
  })
  expect(result).toMatchObject({ same: true, distinct: 4, neverRepeats: true, spread: true })
  expect(result.rocks).toBeGreaterThan(45)
  expect(result.pitch).toBeGreaterThan(110)
  expect(result.gains).toBeGreaterThan(110)
})

test('nested playlists crossfade in sequence or seeded shuffle and loop across the last seam', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { createAudio } = await import('/core.js' as string)
    const render = async (order: string, loop: boolean) => {
      const context = new OfflineAudioContext(1, 6400, 8000)
      const audio = createAudio(undefined, context)
      const base = { format: 1, kind: 'sound' }
      const sounds = ['one', 'two', 'three', 'four'].map((id) => ({ id, sound: id }))
      await Promise.all(
        sounds.map(async ({ id }, index) => {
          await audio.define({
            ...base,
            id,
            voice: { wave: 'sine', hertz: { from: 400, to: 400 }, seconds: { attack: 0, hold: 0.2, release: 0 } },
          })
          audio
            .buffer(id)
            .getChannelData(0)
            .fill((index + 1) / 8)
        }),
      )
      await audio.define({ ...base, id: 'list', source: { type: 'playlist', order, loop, fadeSeconds: 0.05, sounds } })
      await audio.define({
        ...base,
        id: 'nested',
        source: { type: 'randomizer', pool: [{ id: 'entry', sound: 'list' }] },
      })
      audio.play('nested')
      const samples = (await context.startRendering()).getChannelData(0)
      return [400, 1400, 2000, 3200, 4400, 5000, 5600].map((index) => samples[index]! * 8)
    }
    return Promise.all([
      render('sequence', false),
      render('sequence', true),
      render('shuffle', true),
      render('shuffle', true),
    ])
  })
  expect(result[0]).toEqual([1, expect.closeTo(1.5, 5), 2, 3, 4, 4, 0])
  expect(result[1]).toEqual([1, expect.closeTo(1.5, 5), 2, 3, 4, expect.closeTo(2.5, 5), 1])
  expect(result[2]).toEqual(result[3])
  expect(result[2]).not.toEqual(result[1])
  expect([0, 2, 3, 4].map((index) => result[2]![index]).toSorted()).toEqual([1, 2, 3, 4])
})

test('background tracks follow the ambience slider unless a sound names its own bus', async ({ page }) => {
  const audible = await page.evaluate(async (layout) => {
    const { createAudio, createEngine, createSimulation, playBackground } = await import('/core.js' as string)
    const { plan, content } = await createEngine().build()
    async function render(background: number, bus?: string, layered = false) {
      const simulation = createSimulation(plan, content, { players: 1, seed: 42 })
      const context = new OfflineAudioContext(1, 800, 8000)
      const audio = createAudio(layout, context)
      audio.settings({ master: 1, effects: 1, music: 1, background })
      await audio.define({
        format: 1,
        kind: 'sound',
        id: 'wind',
        bus,
        voice: { wave: 'sine', hertz: { from: 400, to: 400 }, seconds: { attack: 0, hold: 0.1, release: 0 } },
      })
      if (layered) {
        await audio.define({
          format: 1,
          kind: 'sound',
          id: 'weather',
          bus,
          source: { type: 'randomizer', pool: [{ id: 'day', sound: 'wind' }] },
        })
        playBackground(simulation, 'day', { fadeSeconds: 0, layers: [{ sound: 'weather', gain: 1 }] })
      } else playBackground(simulation, 'wind', { fadeSeconds: 0 })
      audio.playQueued(simulation)
      return (await context.startRendering()).getChannelData(0).some(Boolean)
    }
    return Promise.all([render(0), render(1), render(0, 'voice'), render(0, 'voice', true)])
  }, newAudioBusLayout())
  expect(audible).toEqual([false, true, true, true])
})
