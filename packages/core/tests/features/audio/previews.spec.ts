import { expect, test } from '@playwright/test'
import type { HeardSound, SoundPreviewResult, SoundPreviewRequest } from '@automataframework/core'
import { openCorePage } from '../../lib/browser-page.ts'

test('A-30c offline auditions follow the audio clock and leave the live mix and simulation alone', async ({ page }) => {
  await openCorePage(page)
  const result = await page.evaluate(async () => {
    Object.assign(globalThis, { process: { env: { NODE_ENV: 'test' } } })
    const core = await import('/core.js' as string)
    const { plan } = await core.engineFor({ modules: [core.developModule()] }).build()
    const tempo = { beatsPerMinute: 120, beatsPerBar: 3 }
    const row = { id: 'turn', from: 'day', to: 'night', at: 'bar', fadeBeats: 0, stinger: 'bell' }
    const score = {
      id: 'score',
      kind: 'music',
      tempo,
      transitions: [row],
      states: [
        { id: 'day', layers: [{ sound: 'wind' }] },
        { id: 'night', layers: [{ sound: 'rain' }] },
      ],
    }
    const simulation = core.createSimulation(plan, core.snapshotOf([score], { score }, 0), { players: 1, seed: 1 })
    const renderer = await core.openRenderer(plan, { parent: document.body })
    core.drawFrame(simulation, renderer)
    const [local, remote] = core.memoryPorts({ origin: 'http://localhost', token: 'test' })
    core.serveRemote(renderer, remote)
    const client = core.connectRemote(local)
    const { call } = client
    const before = core.hashState(simulation)
    const context = new OfflineAudioContext(1, 16000, 8000)
    const audio = core.createAudio(undefined, context)
    const starts: { id: string; at: number; loop: boolean }[] = []
    const names = new Map<AudioBuffer, string>()
    const make = context.createBufferSource.bind(context)
    context.createBufferSource = () => {
      const node = make()
      const start = node.start.bind(node)
      node.start = (at = 0, offset = 0) => {
        starts.push({ id: names.get(node.buffer!)!, at, loop: node.loop })
        start(at, offset)
      }
      return node
    }
    const base = { kind: 'sound', format: 1 }
    const ids = ['wind', 'rain', 'bell']
    await Promise.all(
      ids.map(async (id, index) => {
        const frequency = 200 * (1 + index)
        await audio.define({
          ...base,
          id,
          gain: 0.5,
          voice: {
            wave: 'sine',
            hertz: { from: frequency, to: frequency },
            seconds: { attack: 0, hold: 0.1, release: 0 },
          },
        })
        names.set(audio.buffer(id), id)
      }),
    )
    const entries = ids.map((id) => ({ id, sound: id }))
    await audio.define({ ...base, id: 'pool', source: { type: 'randomizer', pool: entries } })
    await audio.define({ ...base, id: 'list', source: { type: 'playlist', sounds: entries, order: 'sequence' } })
    await audio.define({
      ...base,
      id: 'layers',
      source: {
        type: 'synchronized',
        stems: entries.slice(0, 2).map((item) => ({ id: item.id, sound: item.sound, quality: item.id })),
      },
    })
    await audio.define({
      ...base,
      id: 'scene',
      source: {
        type: 'interactive',
        tempo,
        start: 'day',
        clips: [
          { id: 'day', sound: 'layers' },
          { id: 'night', sound: 'rain' },
        ],
        transitions: [{ ...row, at: 'beat' }],
      },
    })
    audio.playQueued(simulation, core.rendererHost(renderer))
    audio.settings({ master: 0.5, effects: 0.5 })
    const heard = async () => {
      const items: HeardSound[] = await call('sound.heard')
      for (const item of items) {
        if (
          item.why.map((part) => part.what).join() !== 'file,row,distance,bus,quieter,player' ||
          item.loudness !== item.why.reduce((value, part) => value * part.factor, 1)
        )
          throw Error('Wrong gain factors')
      }
      return items
    }
    const preview = async (request: SoundPreviewRequest | null) => {
      starts.length = 0
      const answer: SoundPreviewResult = await call('sound.preview', request)
      if (before !== core.hashState(simulation)) throw Error('Preview changed the simulation.')
      return { picked: answer.picked, starts: [...starts], heard: await heard() }
    }
    const sound = { kind: 'sound' as const, id: 'wind' }
    const once = await preview(sound)
    await audio.define({ ...base, id: 'boost', gain: 16, source: { type: 'randomizer', pool: entries } })
    const boosted = await preview({ ...sound, id: 'boost' })
    const picks = { ...sound, id: 'pool', count: 6, seed: 42 }
    const pool = await preview(picks)
    const repeated = await preview(picks)
    const single = await preview({ ...sound, id: 'layers', quality: 0.5 })
    const named = await preview({ ...sound, id: 'scene', quality: { wind: 0.25, rain: 0.75 } })
    const first = await preview({ ...sound, id: 'list' })
    const next = await preview({ ...sound, id: 'list', next: true })
    const change = { kind: 'transition' as const, id: 'scene', from: 'day', to: 'night' }
    const beat = await preview(change)
    const bar = await preview({ ...change, id: 'score', music: true })
    const stopped = await preview(null)
    audio.play(
      'wind',
      { loop: true, position2D: { x: 550, y: 0 }, volume: 0.5 },
      { position2D: { x: 0, y: 0 }, width: 640 },
    )
    const original = await heard()
    await call('sound.moveEar', { x: 550, y: 0 })
    const near = await heard()
    await call('sound.moveEar', null)
    const back = await heard()
    await call('sound.moveEar', { x: 2000, y: 0 })
    const far = await heard()
    await preview(change)
    client.close()
    const restored = core.hashState(simulation) === before
    const samples = (await context.startRendering()).getChannelData(0)
    const peak = samples.reduce((maximum, value) => Math.max(maximum, Math.abs(value)), 0)
    plan.destroy()
    return {
      once,
      boosted,
      pool,
      repeated,
      single,
      named,
      first,
      next,
      beat,
      bar,
      stopped,
      original,
      near,
      back,
      far,
      restored,
      peak,
    }
  })
  expect(result.once.picked).toEqual([])
  expect(result.once.heard).toMatchObject([{ sound: 'wind', bus: 'effects', loudness: 0.125 }])
  expect(result.boosted.heard[0]?.loudness).toBeCloseTo(1)
  expect(result.boosted.heard[0]?.loudness).toBeLessThanOrEqual(1)
  expect(result.pool.picked).toHaveLength(6)
  expect(result.pool.picked).toEqual(result.repeated.picked)
  expect(result.pool.starts.map((row) => row.id)).toEqual(result.pool.picked)
  expect(result.pool.picked.every((item, index) => item !== result.pool.picked[index - 1])).toBe(true)
  expect(result.pool.heard).toHaveLength(1)
  expect(result.single.heard.map((item) => item.loudness)).toEqual([0.0625, 0.0625])
  expect(result.named.heard.map((item) => item.loudness)).toEqual([0.03125, 0.09375])
  expect(result.first.heard[0]?.sound).toBe('wind')
  expect(result.next.heard[0]?.sound).toBe('rain')
  for (const [preview, at] of [
    [result.beat, 0.5],
    [result.bar, 1.5],
  ] as const) {
    expect(preview.starts.filter((row) => row.at === at)).toEqual([
      { id: 'rain', at, loop: true },
      { id: 'bell', at, loop: false },
    ])
    expect(preview.starts.filter((row) => row.id === 'bell')).toHaveLength(1)
    expect(preview.heard.every((item) => item.sound !== 'bell')).toBe(true)
  }
  expect(result.stopped.heard).toEqual([])
  expect(result.original).toMatchObject([{ at: { x: 550, y: 0 }, loudness: 0.03125 }])
  expect(result.near[0]?.loudness).toBe(0.0625)
  expect(result.far[0]?.loudness).toBe(0)
  expect(result.back).toEqual(result.original)
  expect(result.restored).toBe(true)
  expect(result.peak).toBeGreaterThan(0)
  expect(result.peak).toBeLessThanOrEqual(0.032)
})
