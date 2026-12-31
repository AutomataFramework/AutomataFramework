// Criterion 4: the volumes are real gain nodes, and mute puts the master at 0. Each test checks both what `gain` answers
// and the gain nodes themselves. A node is read only once the audio thread has caught up (`settled`): read straight after
// it is set, a running node can still give the value from before (run 46017760960 read 0.5 for a muted master).
import { expect, test } from '@playwright/test'
import { openCorePage } from '../../lib/browser-page.ts'

type TrackLevel = { id: string; level: number }
type Audio = {
  setGain(bus: string, value: number): void
  mute(on: boolean): void
  gain(bus: string): number
  define(sound: import('../../../src/index.ts').SoundFile): Promise<void>
  load(id: string, bytes: ArrayBuffer): Promise<void>
  playQueued(simulation: import('../../../src/index.ts').Simulation): import('../../../src/index.ts').Heard[]
  played(): number
  stop(id: string): void
  state(): { time: number; tracks: { music: TrackLevel[]; background: TrackLevel[] }; effects: number }
}
type Bus = 'master' | 'music' | 'effects' | 'background'
declare global {
  interface Window {
    audio: Audio
    audioSimulation: import('../../../src/index.ts').Simulation
    audioRenderer: import('../../../src/index.ts').Renderer
    /** The gain nodes, once the audio thread has caught up with what was last set on them. */
    settled(): Promise<Record<Bus, number>>
    /** Every gain node and sound source made, in order: the four buses come first. */
    made: GainNode[]
    sources: { node: AudioBufferSourceNode; started: number[] }[]
    context: AudioContext
    /** `seconds` of silence as a WAV file: 16-bit mono at 8000 samples a second by default. */
    wav(seconds: number, sampleRate?: number): ArrayBuffer
    /** Resolves once the audio clock has reached `time`. */
    until(time: number): Promise<void>
    warnings: string[]
  }
}

test.beforeEach(async ({ page }) => {
  await openCorePage(page)
  await page.evaluate(async () => {
    // Keeps the gain nodes `createAudio` makes, in the order it makes them: master, then music, then effects.
    const made: GainNode[] = []
    window.made = made
    const createGain = AudioContext.prototype.createGain
    AudioContext.prototype.createGain = function (this: AudioContext) {
      const node = createGain.call(this)
      made.push(node)
      return node
    }
    window.sources = []
    const createBufferSource = AudioContext.prototype.createBufferSource
    AudioContext.prototype.createBufferSource = function (this: AudioContext) {
      const node = createBufferSource.call(this)
      const kept = { node, started: [] as number[] }
      const start = node.start.bind(node)
      node.start = (when?: number, offset?: number) => {
        kept.started = [when ?? 0, offset ?? 0]
        start(when, offset)
      }
      window.sources.push(kept)
      return node
    }
    window.warnings = []
    const warn = console.warn
    console.warn = (...words: unknown[]) => {
      window.warnings.push(words.join(' '))
      warn(...words)
    }
    window.wav = (seconds: number, sampleRate = 8000) => {
      const samples = Math.round(sampleRate * seconds)
      const bytes = new ArrayBuffer(44 + samples * 2)
      const view = new DataView(bytes)
      const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
      text(0, 'RIFF')
      view.setUint32(4, 36 + samples * 2, true)
      text(8, 'WAVEfmt ')
      view.setUint32(16, 16, true)
      view.setUint16(20, 1, true)
      view.setUint16(22, 1, true)
      view.setUint32(24, sampleRate, true)
      view.setUint32(28, sampleRate * 2, true)
      view.setUint16(32, 2, true)
      view.setUint16(34, 16, true)
      text(36, 'data')
      view.setUint32(40, samples * 2, true)
      return bytes
    }
    const { createAudio, createEngine, createSimulation, hostOf, openRenderer } = await import(`${'/core.js'}`)
    const { plan, content } = await createEngine().build()
    window.audioSimulation = createSimulation(plan, content, { players: 1, seed: 1 })
    window.audioRenderer = await openRenderer(plan, { host: hostOf(window.audioSimulation.state) })
    window.audio = createAudio()
    const [master, music, effects, background] = made as [GainNode, GainNode, GainNode, GainNode]
    const context = master.context as AudioContext
    window.context = context
    window.until = (time: number) =>
      new Promise((resolve) => {
        const look = (): void => void (context.currentTime >= time ? resolve() : setTimeout(look, 5))
        look()
      })
    window.settled = async () => {
      // Three blocks of sound after now, the audio thread has taken in every value set before now. A stopped context
      // has no audio thread, so its nodes already read what was set.
      const after = context.currentTime + (3 * 128) / context.sampleRate
      const wait = (): Promise<void> =>
        context.state === 'running' && context.currentTime < after
          ? new Promise((r) => setTimeout(r, 1)).then(wait)
          : Promise.resolve()
      await wait()
      return {
        master: master.gain.value,
        music: music.gain.value,
        effects: effects.gain.value,
        background: background.gain.value,
      }
    }
  })
})

test("setGain('music', 0.3) reads back 0.3 from the gain node, and the other buses are not moved", async ({ page }) => {
  const { read, nodes } = await page.evaluate(async () => {
    window.audio.setGain('music', 0.3)
    return { read: ['music', 'effects', 'master'].map((bus) => window.audio.gain(bus)), nodes: await window.settled() }
  })
  expect(read[0]).toBeCloseTo(0.3, 5)
  expect(read.slice(1)).toEqual([1, 1])
  expect(nodes.music).toBeCloseTo(0.3, 5)
  expect([nodes.effects, nodes.master, nodes.background]).toEqual([1, 1, 1])
})

test("criterion 4: setGain('background', 0.4) moves the background bus alone", async ({ page }) => {
  const { read, nodes } = await page.evaluate(async () => {
    window.audio.setGain('background', 0.4)
    return {
      read: ['background', 'music', 'effects'].map((bus) => window.audio.gain(bus)),
      nodes: await window.settled(),
    }
  })
  expect(read[0]).toBeCloseTo(0.4, 5)
  expect(read.slice(1)).toEqual([1, 1])
  expect(nodes.background).toBeCloseTo(0.4, 5)
  expect([nodes.music, nodes.effects, nodes.master]).toEqual([1, 1, 1])
})

test('mute(true) puts the master at 0 and mute(false) brings back the volume it had', async ({ page }) => {
  const { read, nodes } = await page.evaluate(async () => {
    const { audio } = window
    audio.setGain('master', 0.5)
    audio.mute(true)
    const muted = [audio.gain('master'), (await window.settled()).master]
    audio.setGain('master', 0.25)
    const stillMuted = [audio.gain('master'), (await window.settled()).master]
    audio.mute(false)
    const back = [audio.gain('master'), (await window.settled()).master]
    return { read: [muted[0], stillMuted[0], back[0]], nodes: [muted[1], stillMuted[1], back[1]] }
  })
  expect(read.slice(0, 2)).toEqual([0, 0])
  expect(read[2]).toBeCloseTo(0.25, 5)
  expect(nodes.slice(0, 2)).toEqual([0, 0])
  expect(nodes[2]).toBeCloseTo(0.25, 5)
})

test('a volume stays between 0 and 1', async ({ page }) => {
  const read = await page.evaluate(async () => {
    window.audio.setGain('effects', 3)
    const high = [window.audio.gain('effects'), (await window.settled()).effects]
    window.audio.setGain('effects', -1)
    return [...high, window.audio.gain('effects'), (await window.settled()).effects]
  })
  expect(read).toEqual([1, 1, 0, 0])
})

test('a loaded sound plays what the game asked for, and the list is emptied', async ({ page }) => {
  const left = await page.evaluate(async () => {
    const { takeSounds, playSound } = await import(`${'/core.js'}`)
    await window.audio.load('blip', window.wav(0.1))
    playSound(window.audioSimulation, 'blip')
    playSound(window.audioSimulation, 'missing')
    window.audio.playQueued(window.audioSimulation)
    return takeSounds(window.audioSimulation).length
  })
  expect(left).toBe(0)
})

// Review finding 4 (#68): music asked for with `loop` at the start of every game stacked a copy per game.
// Step 6 changed this case: it played 'blip' twice in one frame and counted two. Criterion 6 now makes that one
// sound, so the two effects are two different sounds; what the case checks (each effect plays) is the same.
test('a looping sound asked for again while it loops is left playing, once; an effect plays each time', async ({
  page,
}) => {
  const counts = await page.evaluate(async () => {
    const { playSound } = await import(`${'/core.js'}`)
    const { audio } = window
    await audio.load('blip', window.wav(0.1))
    await audio.load('chime', window.wav(0.1))
    await audio.load('song', window.wav(0.1))
    for (let game = 0; game < 3; game += 1) {
      playSound(window.audioSimulation, 'song', { loop: true, bus: 'music' })
      audio.playQueued(window.audioSimulation)
    }
    const music = audio.played()
    playSound(window.audioSimulation, 'blip')
    playSound(window.audioSimulation, 'chime')
    audio.playQueued(window.audioSimulation)
    const withEffects = audio.played()
    audio.stop('song')
    playSound(window.audioSimulation, 'song', { loop: true, bus: 'music' })
    audio.playQueued(window.audioSimulation)
    return [music, withEffects, audio.played()]
  })
  expect(counts).toEqual([1, 3, 4])
})

/** A real press, the way a person wakes sound (WebKit keeps it off until one), then waits for the audio clock to run. */
async function wake(page: import('@playwright/test').Page): Promise<void> {
  await page.mouse.click(5, 5)
  await page.waitForFunction(() => window.context.state === 'running' && window.context.currentTime > 0)
}

// Criterion 8, read on the gain nodes: a track's own gain is part way through a fade, then 1, and the old track's goes
// to 0 and it is stopped. Every wait is on the audio clock, never a sleep.
test('criterion 8: music fades in on its own gain node, and a new track fades the old one out', async ({ page }) => {
  await wake(page)
  const read = await page.evaluate(async () => {
    const { playMusic } = await import(`${'/core.js'}`)
    const { audio, context } = window
    await audio.load('garden', window.wav(6))
    await audio.load('cave', window.wav(6))
    const begun = context.currentTime
    playMusic(window.audioSimulation, 'garden')
    audio.playQueued(window.audioSimulation)
    const garden = window.made[4] as GainNode
    await window.until(begun + 0.75)
    const partWay = garden.gain.value
    const stateWay = audio.state().tracks.music
    await window.until(begun + 1.6)
    const full = garden.gain.value
    const changed = context.currentTime
    playMusic(window.audioSimulation, 'cave')
    audio.playQueued(window.audioSimulation)
    const cave = window.made[5] as GainNode
    await window.until(changed + 0.75)
    const both = [garden.gain.value, cave.gain.value, audio.state().tracks.music.length]
    await window.until(changed + 1.6)
    audio.playQueued(window.audioSimulation)
    return {
      partWay,
      stateWay,
      full,
      both,
      after: [garden.gain.value, cave.gain.value],
      end: audio.state().tracks.music,
    }
  })
  expect(read.partWay).toBeGreaterThan(0)
  expect(read.partWay).toBeLessThan(1)
  expect(read.stateWay).toHaveLength(1)
  expect(read.full).toBeCloseTo(1, 5)
  expect(read.both[0]).toBeGreaterThan(0)
  expect(read.both[0]).toBeLessThan(1)
  expect(read.both[1]).toBeGreaterThan(0)
  expect(read.both[1]).toBeLessThan(1)
  expect(read.both[2]).toBe(2)
  // Equal-power on the gain nodes themselves (the owner: loudness is heard on a log scale): no dip half way.
  const [gardenHalf = 0, caveHalf = 0] = read.both
  const power = gardenHalf ** 2 + caveHalf ** 2
  expect(power).toBeGreaterThanOrEqual(0.9)
  expect(power).toBeLessThanOrEqual(1.1)
  expect(read.after[0]).toBeCloseTo(0, 5)
  expect(read.after[1]).toBeCloseTo(1, 5)
  expect(read.end).toEqual([{ id: 'cave', level: 1 }])
})

test('criteria 2 and 3: the same track asked every frame makes one copy; resume starts where it was', async ({
  page,
}) => {
  await wake(page)
  const read = await page.evaluate(async () => {
    const { playMusic } = await import(`${'/core.js'}`)
    const { audio, context } = window
    await audio.load('garden', window.wav(20))
    await audio.load('cave', window.wav(20))
    const before = audio.played()
    for (let frame = 0; frame < 30; frame += 1) {
      playMusic(window.audioSimulation, 'garden')
      audio.playQueued(window.audioSimulation)
    }
    const copies = audio.played() - before
    const left = context.currentTime
    await window.until(left + 0.5)
    playMusic(window.audioSimulation, 'cave')
    audio.playQueued(window.audioSimulation)
    const reached = context.currentTime - left
    await window.until(context.currentTime + 1.6)
    playMusic(window.audioSimulation, 'garden', { resume: true })
    audio.playQueued(window.audioSimulation)
    const last = window.sources.at(-1)
    return { copies, reached, offset: last?.started[1] ?? -1 }
  })
  expect(read.copies).toBe(1)
  expect(Math.abs(read.offset - read.reached)).toBeLessThanOrEqual(0.05)
})

test('criteria 5 and 7: 40 effects at once leave 16 playing, each a little higher or lower; pitch 0 is none', async ({
  page,
}) => {
  await wake(page)
  const read = await page.evaluate(async () => {
    const { playSound } = await import(`${'/core.js'}`)
    const { audio } = window
    const ids = [...Array.from({ length: 40 }, (_, n) => `star-${n}`), 'voice']
    await Promise.all(ids.map((id) => audio.load(id, window.wav(4))))
    const first = window.sources.length
    for (let n = 0; n < 40; n += 1) playSound(window.audioSimulation, `star-${n}`)
    audio.playQueued(window.audioSimulation)
    const rates = window.sources.slice(first).map((source) => source.node.playbackRate.value)
    const effects = audio.state().effects
    playSound(window.audioSimulation, 'voice', { pitch: 0 })
    audio.playQueued(window.audioSimulation)
    return { rates, effects, plain: window.sources.at(-1)?.node.playbackRate.value }
  })
  expect(read.effects).toBe(16)
  expect(read.rates).toHaveLength(40)
  expect(read.rates.every((rate) => rate >= 0.95 && rate <= 1.05)).toBe(true)
  expect(new Set(read.rates).size).toBeGreaterThan(1)
  expect(read.plain).toBe(1)
})

test('criterion 10: a track that is not loaded plays nothing, keeps what plays, and warns once naming it', async ({
  page,
}) => {
  await wake(page)
  const read = await page.evaluate(async () => {
    const { playMusic, playSound } = await import(`${'/core.js'}`)
    const { audio } = window
    await audio.load('garden', window.wav(6))
    playMusic(window.audioSimulation, 'garden')
    audio.playQueued(window.audioSimulation)
    const played = audio.played()
    for (let frame = 0; frame < 5; frame += 1) {
      playMusic(window.audioSimulation, 'nowhere')
      playSound(window.audioSimulation, 'ghost')
      audio.playQueued(window.audioSimulation)
    }
    return {
      music: audio.state().tracks.music.map((track) => track.id),
      more: audio.played() - played,
      warnings: window.warnings,
    }
  })
  expect(read.music).toEqual(['garden'])
  expect(read.more).toBe(0)
  expect(read.warnings.filter((line) => line.includes('"nowhere"'))).toHaveLength(1)
  expect(read.warnings.filter((line) => line.includes('"ghost"'))).toHaveLength(1)
})

// Criterion 11. Chromium in the tests lets sound play before a press, so the case holds the clock itself, as a
// browser that waits for a press does (WebKit already does).
test('criterion 11: before the first press music waits and starts from its beginning; effects are dropped', async ({
  page,
}) => {
  const before = await page.evaluate(async () => {
    const { playMusic, playSound } = await import(`${'/core.js'}`)
    const { audio, context } = window
    await context.suspend()
    await audio.load('garden', window.wav(6))
    await audio.load('chime', window.wav(1))
    playMusic(window.audioSimulation, 'garden')
    playSound(window.audioSimulation, 'chime')
    audio.playQueued(window.audioSimulation)
    return { played: audio.played(), effects: audio.state().effects, offset: window.sources.at(-1)?.started[1] }
  })
  expect(before).toEqual({ played: 1, effects: 0, offset: 0 })
  await wake(page)
  const after = await page.evaluate(async () => {
    const { audio, context } = window
    await window.until(context.currentTime + 1.6)
    audio.playQueued(window.audioSimulation)
    return { played: audio.played(), music: audio.state().tracks.music }
  })
  expect(after).toEqual({ played: 1, music: [{ id: 'garden', level: 1 }] })
})

test('criterion 4: background sound plays on its own bus and never touches the music', async ({ page }) => {
  await wake(page)
  const read = await page.evaluate(async () => {
    const { playMusic, playBackground, stopMusic } = await import(`${'/core.js'}`)
    const { audio, context } = window
    await audio.load('garden', window.wav(6))
    await audio.load('wind', window.wav(6))
    playMusic(window.audioSimulation, 'garden')
    playBackground(window.audioSimulation, 'wind')
    audio.playQueued(window.audioSimulation)
    await window.until(context.currentTime + 1.6)
    stopMusic(window.audioSimulation)
    audio.playQueued(window.audioSimulation)
    await window.until(context.currentTime + 1.6)
    audio.playQueued(window.audioSimulation)
    return audio.state().tracks
  })
  expect(read.music).toEqual([])
  expect(read.background).toEqual([{ id: 'wind', level: 1 }])
})

// Gauntlet round 1, F1 (touch first): on a phone or a tablet the first press is a finger, not a mouse. A finger's tap
// wakes sound, and wakes it again if the device held it after (a call, Safari's own pause), not only the first time.
test('criterion 11, touch: a finger tap wakes sound, and wakes it again after the device held it', async ({
  page,
  hasTouch,
}) => {
  test.skip(!hasTouch, 'a finger needs a touch screen: the touch profiles run this case')
  await page.evaluate(() => window.context.suspend())
  await page.touchscreen.tap(5, 5)
  await page.waitForFunction(() => window.context.state === 'running')
  await page.evaluate(() => window.context.suspend())
  await page.touchscreen.tap(5, 5)
  await page.waitForFunction(() => window.context.state === 'running')
})

// Gauntlet round 1, N1, criterion 6 in a browser: two asks for one sound in one frame make one sound.
test('criterion 6: the same sound asked twice in one frame plays once', async ({ page }) => {
  await wake(page)
  const more = await page.evaluate(async () => {
    const { playSound } = await import(`${'/core.js'}`)
    const { audio } = window
    await audio.load('blip', window.wav(1))
    const before = audio.played()
    playSound(window.audioSimulation, 'blip')
    playSound(window.audioSimulation, 'blip')
    audio.playQueued(window.audioSimulation)
    return audio.played() - before
  })
  expect(more).toBe(1)
})

test('B66: a looping marked sound renews its mark on each audible tick without restarting', async ({ page }) => {
  await wake(page)
  const result = await page.evaluate(async () => {
    const { playSound } = await import(`${'/core.js'}`)
    const { listenFrom2D } = await import(`${'/core.js'}`)
    const { audio, wav } = window
    await audio.load('water', wav(1))
    const tick = (x: number) => {
      listenFrom2D(window.audioRenderer, { x: 0, y: 0 }, 200)
      playSound(window.audioSimulation, 'water', {
        loop: true,
        mark: 'stream',
        markKind: 'bell',
        danger: true,
        lift: 'above',
        position2D: { x, y: 0 },
        reach: { near: 100, far: 300 },
      })
      return audio.playQueued(window.audioSimulation)
    }
    const marks = Array.from({ length: 300 }, () => tick(-200))
    return { marks, silent: tick(300), again: tick(0), started: audio.played() }
  })
  const mark = {
    id: 'water',
    mark: 'stream',
    markKind: 'bell',
    danger: true,
    lift: 'above',
    position2D: { x: -200, y: 0 },
    pan: -0.8,
    gain: 0.5,
    near: false,
    seconds: expect.closeTo(1, 2),
  }
  expect(result.marks).toEqual(Array.from({ length: 300 }, () => [mark]))
  expect(result.silent).toEqual([])
  expect(result.again).toEqual([{ ...mark, near: true, position2D: { x: 0, y: 0 }, pan: 0, gain: 1 }])
  expect(result.started).toBe(1)
})

test('B26: the left edge favours the left channel and an unplaced sound is centred', async ({ page }) => {
  await wake(page)
  const levels = await page.evaluate(async () => {
    const { playSound } = await import(`${'/core.js'}`)
    const { listenFrom2D } = await import(`${'/core.js'}`)
    const { context, audio, made, until, wav } = window
    const split = context.createChannelSplitter(2)
    // A splitter uses discrete channels. Match the speaker destination's mono-to-stereo upmix first.
    const stereo = new GainNode(context, { channelCount: 2, channelCountMode: 'explicit' })
    made[0]!.connect(stereo).connect(split)
    const meters = [0, 1].map((channel) => {
      const meter = context.createAnalyser()
      split.connect(meter, channel)
      return meter
    })
    // The meters can read adjacent audio blocks. Fit whole cycles in each window so phase cannot change the RMS.
    const period = meters[0]!.fftSize / 16
    const tone = wav(1, context.sampleRate)
    const data = new DataView(tone)
    for (let index = 0; index < context.sampleRate; index++)
      data.setInt16(44 + index * 2, 8000 * Math.sin((index * 2 * Math.PI) / period), true)
    await audio.load('tone', tone)
    const measure = async (placed: boolean) => {
      listenFrom2D(window.audioRenderer, { x: 0, y: 0 }, 200)
      playSound(window.audioSimulation, 'tone', { pitch: 0, ...(placed && { position2D: { x: -100, y: 0 } }) })
      audio.playQueued(window.audioSimulation)
      await until(context.currentTime + 0.15)
      const result = meters.map((meter) => {
        const samples = new Float32Array(meter.fftSize)
        meter.getFloatTimeDomainData(samples)
        return Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length)
      })
      audio.stop('tone')
      return { left: result[0]!, right: result[1]! }
    }
    return { edge: await measure(true), centre: await measure(false) }
  })
  expect(levels.edge.left).toBeGreaterThan(0.05)
  expect(levels.edge.left).toBeGreaterThanOrEqual(4 * levels.edge.right)
  expect(levels.centre.left).toBeGreaterThan(0.05)
  expect(levels.centre.left).toBeCloseTo(levels.centre.right, 4)
})

test('invalid voices create no audio nodes', async ({ page }) => {
  const count = await page.evaluate(async () => {
    const { playVoice } = await import('/core.js' as string)
    const context = new OfflineAudioContext(1, 4800, 48000)
    let created = 0
    context.createGain = () => {
      created++
      return new GainNode(context)
    }
    const seconds = { attack: 0.01, hold: 0.03, release: 0.05 }
    const hertz = { from: 800, to: 400 }
    const voice = { wave: 'noise', seconds, hertz }
    const output = context.destination
    playVoice(context, output, { ...voice, seconds: { attack: 0, hold: 0, release: 0 } }, 1)
    for (const value of [-0.01, NaN, Infinity, -Infinity, 0]) {
      playVoice(context, output, voice, value)
      playVoice(context, output, { ...voice, hertz: { ...hertz, from: value } }, 1)
      playVoice(context, output, { ...voice, wave: 'sine', hertz: { ...hertz, to: value } }, 1)
      if (value === 0) continue
      playVoice(context, output, voice, 1, value)
      for (const phase of ['attack', 'hold', 'release']) {
        playVoice(context, output, { ...voice, seconds: { ...seconds, [phase]: value } }, 1)
      }
    }
    return created
  })
  expect(count).toBe(0)
})

test('waves and seeded noise give equal nonzero samples on repeated offline renders', async ({ page }) => {
  const results = await page.evaluate(async () => {
    const { playVoice } = await import('/core.js' as string)
    async function samples(wave: string, seed: number) {
      const context = new OfflineAudioContext(1, 4800, 48000)
      playVoice(
        context,
        context.destination,
        {
          wave,
          seed,
          hertz: { from: 800, to: 400 },
          seconds: { attack: 0.01, hold: 0.03, release: 0.05 },
        },
        0.5,
      )
      return (await context.startRendering()).getChannelData(0)
    }
    return Promise.all(
      ['sine', 'triangle', 'square', 'saw', 'noise'].map(async (wave) => {
        const [first, second, other] = await Promise.all([samples(wave, 7), samples(wave, 7), samples(wave, 8)])
        return (
          first.some(Boolean) &&
          first.every((value, index) => value === second[index]) &&
          first.some((value, index) => value !== other[index]) === (wave === 'noise') &&
          !first.slice(4400).some(Boolean)
        )
      }),
    )
  })
  expect(results).toEqual([true, true, true, true, true])
})

test('playSound uses a voice without fetching a recording and respects its mix', async ({ page }) => {
  await wake(page)
  const mix = await page.evaluate(async () => {
    const { playSound, playMusic, firstUid } = await import('/core.js' as string)
    const { audio, audioSimulation, made, sources } = window
    await audio.define({
      format: 1,
      kind: 'sound',
      uid: firstUid('sound', 'alert'),
      id: 'alert',
      voice: {
        wave: 'triangle',
        hertz: { from: 320, to: 640 },
        seconds: { attack: 0, hold: 0.1, release: 0 },
        layers: [{ id: 'noise', wave: 'noise', delay: 0.25, gain: 0.2, seed: 7 }],
      },
      loop: { start: 0.25, end: 0.32 },
      gain: 0.5,
      bus: 'background',
      pitchSpread: 0,
    })
    const destinations: AudioNode[] = []
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (this: AudioNode, node: AudioNode) {
      destinations.push(node)
      return connect.call(this, node as never)
    } as typeof connect
    playSound(audioSimulation, 'alert', { volume: 0.5 })
    audio.playQueued(audioSimulation)
    await window.settled()
    const source = sources[0]!.node
    const samples = source.buffer!.getChannelData(0)
    const rate = source.buffer!.sampleRate
    playMusic(audioSimulation, 'alert')
    audio.playQueued(audioSimulation)
    const music = sources.at(-1)!.node
    return [
      samples.slice(0, rate * 0.1).some(Boolean),
      source.playbackRate.value,
      made[4]!.gain.value,
      destinations.includes(made[3]!),
      samples.slice(rate * 0.15, rate * 0.24).some(Boolean),
      samples.slice(rate * 0.26).some(Boolean),
      music.loop,
      music.loopStart,
      music.loopEnd,
    ]
  })
  expect(mix).toEqual([true, 1, 0.25, true, false, true, true, 0.25, 0.32])
})
