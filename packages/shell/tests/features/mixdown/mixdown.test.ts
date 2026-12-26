// Criterion 11a: where each sound of a round goes in its video.
import type { Ask } from '@automataframework/core'
import { expect, test } from 'bun:test'
import { type AudioFiles, mixDown, soundPlan } from '../../../src/sound/mixdown.ts'

const tune = (id: string): Ask => ({ track: 'music', id, options: {} })
const levels = { master: 0.5, music: 0.4, effects: 0.8, background: 0.2 }
/** `count` ticks that ask for nothing, with `asks` put in at the ticks named. */
const ticks = (count: number, asks: Record<number, Ask[]> = {}): Ask[][] =>
  Array.from({ length: count }, (_, tick) => asks[tick] ?? [])

test('an effect plays at its tick, at its volume under its bus and the master', () => {
  const plan = soundPlan(ticks(4, { 2: [{ id: 'jump', options: { volume: 0.5 } }] }), levels)
  expect(plan).toEqual([{ id: 'jump', at: 2 / 60, volume: 0.5 * 0.8 * 0.5, loop: false, fadeIn: false }])
})

test('an effect asked to loop plays once, however often it is asked', () => {
  const loop = { id: 'hum', options: { loop: true, bus: 'background' as const } }
  const plan = soundPlan(ticks(3, { 0: [loop], 1: [loop], 2: [loop] }), levels)
  expect(plan).toEqual([{ id: 'hum', at: 0, volume: 0.2 * 0.5, loop: true, fadeIn: false }])
  const once = { id: 'hum', options: {} }
  expect(soundPlan([[loop], [once], [loop]], levels).map((play) => play.loop)).toEqual([true, false])
})

test('music asked every tick plays once; a new track fades in as the old one fades out; a stop fades it out', () => {
  const asks = ticks(180, {})
  for (let tick = 0; tick < 60; tick += 1) asks[tick] = [tune('calm')]
  for (let tick = 60; tick < 120; tick += 1) asks[tick] = [tune('boss')]
  asks[120] = [{ track: 'music', id: undefined, options: {} }]
  expect(soundPlan(asks, levels)).toEqual([
    // Already playing when the round began: at full from its start.
    { id: 'calm', at: 0, volume: 0.4 * 0.5, loop: true, fadeIn: false, stop: 1 },
    { id: 'boss', at: 1, volume: 0.4 * 0.5, loop: true, fadeIn: true, stop: 2 },
  ])
})

test('background sound keeps to its own bus beside the music', () => {
  const plan = soundPlan(
    ticks(2, {
      0: [
        { track: 'music', id: 'calm', options: {} },
        { track: 'background', id: 'wind', options: {} },
      ],
    }),
    levels,
  )
  expect(plan).toEqual([
    { id: 'calm', at: 0, volume: 0.4 * 0.5, loop: true, fadeIn: false },
    { id: 'wind', at: 0, volume: 0.2 * 0.5, loop: true, fadeIn: false },
  ])
})

const listener = {
  position3D: { x: 0, y: 0, z: 0 },
  forward3D: { x: 0, y: 0, z: -1 },
  up3D: { x: 0, y: 1, z: 0 },
}
const bell = { id: 'bell', options: { position3D: { x: 16, y: 0, z: 0 }, volume: 0.5 } }
test('CAM-52 each tick uses its own listener for pan and distance under the bus and master', () => {
  const turned = { ...listener, forward3D: { x: 0, y: 0, z: 1 } }
  const plan = soundPlan([[bell], [bell], [bell]], levels, [listener, undefined, turned])
  expect(plan[0]).toMatchObject({ pan: 0.8, volume: 0.1 })
  expect(plan[1]).toEqual({ id: 'bell', at: 1 / 60, volume: 0.2, loop: false, fadeIn: false })
  expect(plan[2]).toMatchObject({ pan: -0.8, volume: 0.1 })
  expect(
    soundPlan([[{ ...bell, options: { ...bell.options, reach: { near: 1, far: 10 } } }]], levels, [listener])[0]
      ?.volume,
  ).toBe(0)
})

async function render(plan: ReturnType<typeof soundPlan>, files?: AudioFiles) {
  const starts: number[] = []
  const changes: number[][] = []
  const stops: number[] = []
  const routes: string[] = []
  class Node {
    connect(next: Node) {
      routes.push(next.constructor.name)
      return next
    }
  }
  class Output extends Node {}
  class SimulationHost {
    destination = new Output()
    readonly length: number
    readonly sampleRate: number
    constructor(_channels: number, length: number, sampleRate: number) {
      this.length = length
      this.sampleRate = sampleRate
    }
    createGain() {
      return new Gain()
    }
    createBufferSource() {
      return new Source()
    }
    async startRendering() {
      return {}
    }
  }
  class Source extends Node {
    started = false
    playbackRate = { value: 1 }
    addEventListener() {}
    start(at: number) {
      starts.push(at)
      this.started = true
    }
    stop(at: number) {
      if (!this.started) throw Error('Cannot stop a source before starting it')
      stops.push(at)
    }
  }
  class Gain extends Node {
    gain = {
      cancelScheduledValues(at: number) {
        while (changes.length && changes.at(-1)![1]! >= at) changes.pop()
      },
      setValueAtTime(value: number, at: number) {
        changes.push([value, at])
      },
      linearRampToValueAtTime(value: number, at: number) {
        changes.push([value, at])
      },
    }
  }
  class Panner extends Node {
    constructor(_context: SimulationHost, { pan }: { pan: number }) {
      super()
      expect(pan).toBe(0.8)
    }
  }
  const replacements = {
    OfflineAudioContext: SimulationHost,
    AudioBufferSourceNode: Source,
    GainNode: Gain,
    StereoPannerNode: Panner,
  }
  const originals = Object.fromEntries(
    Object.keys(replacements).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]),
  )
  Object.assign(globalThis, replacements)
  try {
    await mixDown(plan, () => ({ duration: 1 }) as AudioBuffer, 240, files)
    return { routes, changes, starts, stops }
  } finally {
    for (const [key, descriptor] of Object.entries(originals)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  }
}

test('CAM-52 mixDown routes only off-centre sources through a stereo panner', async () => {
  const ahead = { id: 'ahead', options: { position3D: { x: 0, y: 0, z: -5 } } }
  const { routes } = await render(soundPlan([[bell, ahead, { id: 'plain', options: {} }]], levels, [listener]))
  expect(routes).toEqual(['Gain', 'Panner', 'Output', 'Gain', 'Output', 'Gain', 'Output'])
})

test('a replay fades from the interrupted level and can cut without cancelAndHoldAtTime', async () => {
  const track = { id: 'wind', at: 1, volume: 0.8, loop: true, fadeIn: true, stop: 2 }
  const faded = await render([{ ...track, fadeInSeconds: 2 }])
  expect(faded.changes.slice(-2)).toEqual([
    [0.4, 2],
    [0, 3.5],
  ])
  expect(faded.stops).toEqual([3.5])
  const cut = await render([{ ...track, fadeInSeconds: 0, fadeOutSeconds: 0 }])
  expect(cut.changes.at(-1)).toEqual([0.8, 2])
  expect(cut.stops).toEqual([2])
})

const river = (gain: number): Ask => ({
  track: 'music',
  id: 'river',
  options: { layers: [{ sound: 'waves', gain }], resume: true, fadeSeconds: 3 },
})

test('a replay mixes the changing layers, cut and resumed positions of a music state', () => {
  const cut: Ask = { track: 'music', id: 'storm', options: { fadeSeconds: 0 } }
  const plan = soundPlan([[river(0)], [river(0.5)], [cut], [river(1)]], levels)
  expect(plan).toMatchObject([
    { id: 'waves', gains: [{ gain: 0 }, { gain: 0.5 }], fadeOutSeconds: 0 },
    { id: 'storm', fadeIn: false, fadeOutSeconds: 3 },
    { id: 'waves', offset: plan[0]!.stop, fadeInSeconds: 3 },
  ])
})

test('a pool containing a looping playlist starts once across repeated ticks', () => {
  const ask = { id: 'weather', options: {} }
  const base = { format: 1, kind: 'sound' } as const
  const pool = [{ id: 'day', sound: 'wind' }]
  const plan = (loop: boolean, sound = 'gust') =>
    soundPlan([[ask], [ask], [ask]], levels, undefined, {
      definitions: [
        { ...base, id: 'weather', source: { type: 'randomizer', pool } },
        { ...base, id: 'wind', source: { type: 'playlist', order: 'sequence', loop, sounds: [{ id: 'one', sound }] } },
      ],
    })
  expect(plan(true)).toMatchObject([{ id: 'weather', at: 0, loop: true }])
  expect(plan(false)).toHaveLength(3)
  expect(plan(false, 'weather')).toHaveLength(3)
})

const weather: AudioFiles = {
  definitions: [
    {
      format: 1,
      kind: 'sound',
      id: 'weather',
      source: {
        type: 'randomizer',
        pool: [
          { id: 'steady', sound: 'wind' },
          { id: 'brief', sound: 'gust' },
        ],
      },
    },
    {
      format: 1,
      kind: 'sound',
      id: 'wind',
      source: { type: 'playlist', order: 'sequence', loop: true, sounds: [{ id: 'one', sound: 'breeze' }] },
    },
  ],
}

test.each(['music', 'background'] as const)(
  'a cut stops the active %s source and cancels later cycles',
  async (track) => {
    const asks = ticks(240, {
      0: [{ track, id: 'wind', options: {} }],
      90: [{ track, id: undefined, options: { fadeSeconds: 0 } }],
    })
    const { starts, stops } = await render(soundPlan(asks, levels, undefined, weather), weather)
    expect(stops).toEqual([1.5])
    expect(starts).toEqual([0, 1])
  },
)

test('a mixed pool plays a gust once, then starts just one looping playlist', async () => {
  const ask = { id: 'weather', options: {} }
  const asks = ticks(240, { 0: [ask], 90: [ask], 120: [ask], 180: [ask] })
  const { starts } = await render(soundPlan(asks, levels, undefined, weather), weather)
  expect(starts).toEqual([0, 1.5, 2.5, 3.5])
})
