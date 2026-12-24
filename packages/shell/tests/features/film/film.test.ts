import { testRenderer } from '../../../../../tests/lib/renderer.ts'
// Criterion 11a: the film saves a picture of the moment shown, or the whole round as a video, through the one seam
// for files (`Files`). Stand-ins here for the canvas, the game, the encoder and the host; the browsers' own encoding
// is walked in `save-replay.spec.ts`.
import { type SimulationHost, createSimulationHost, hasListener3D, listenFrom3D } from '@automataframework/core'
import { expect, test } from 'bun:test'
import type { Files } from '../../../src/host/host.ts'
import { createFilm } from '../../../src/film/film.ts'
import { type ReplayPort, createViewer } from '../../../src/replay/viewer.ts'

type Saved = { file: Blob; name: string }
/** A stand-in for one of the encoder's parts that the film only hands on. */
class Plain {
  standIn = true
}

/** A stand-in round of `ticks` ticks from tick 100, a canvas, an encoder, and where the files go. */
function standIn(
  options: {
    own?: SimulationHost
    draw?: () => void
    sandboxed?: boolean
    ticks?: number
    stopAfter?: number
    stopAtFinish?: boolean
    stopAudioAfter?: number
    /** What the encoder waits for before it takes each frame. */
    encoding?: () => Promise<void>
  } = {},
) {
  const ticks = options.ticks ?? 90
  let tick = 0
  const drawn: number[] = []
  const filmed: { at: number; tick: number }[] = []
  const buffers: number[] = []
  const saved: Saved[] = []
  let cancelled = 0
  const port: ReplayPort = {
    first: 100,
    last: 100 + ticks,
    marks: [],
    seek: (to) => void (tick = to),
    step: () => void (tick += 1),
    drain: () => (tick === 101 ? [{ id: 'jump', options: {} }] : []),
    close: () => {},
  }
  const viewer = createViewer(() => {})
  viewer.open(port)
  viewer.command('go-to', 130)
  // The picture and each video frame are 2D copies, made at once: each says the tick the canvas was copied at.
  let copied = -1
  const still = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage: () => void (copied = tick) }),
    toBlob: (done: (blob: Blob | null) => void, type: string) => done(new Blob([`${type} at ${copied}`], { type })),
  }
  const canvas = { width: 640, height: 360, ownerDocument: { createElement: () => still } }
  let film: ReturnType<typeof createFilm>
  let loads = 0
  const media = async () => ({
    loads: (loads += 1),
    Output: class {
      target = { buffer: new ArrayBuffer(8) }
      addVideoTrack(): void {}
      addAudioTrack(): void {}
      async start(): Promise<void> {}
      async cancel(): Promise<void> {
        cancelled += 1
      }
      async finalize(): Promise<void> {
        if (options.stopAtFinish) film.stop()
      }
    },
    Mp4OutputFormat: Plain,
    BufferTarget: Plain,
    Quality: Plain,
    CanvasSource: class {
      async add(at: number): Promise<void> {
        filmed.push({ at, tick: copied })
        if (filmed.length === options.stopAfter) film.stop()
        await options.encoding?.()
      }
    },
    AudioBufferSource: class {
      async add(buffer: AudioBuffer): Promise<void> {
        buffers.push(buffer.length)
        if (buffers.length === options.stopAudioAfter) film.stop()
      }
    },
    canEncodeVideo: async () => true,
    getFirstEncodableAudioCodec: async () => (options.stopAudioAfter ? 'aac' : null),
  })
  const files: Files = {
    sandboxed: options.sandboxed === true,
    ...(options.sandboxed ? { hostName: 'Ruken' } : {}),
    saveFile: async (file, name) => void saved.push({ file, name }),
  }
  film = createFilm({
    ...(options.own && { own: options.own }),
    game: {} as never,
    session: { state: () => ({ tick }) as never, replay: () => port },
    stage: {
      canvas: canvas as never,
      draw: () => {
        drawn.push(tick)
        options.draw?.()
      },
    },
    viewer,
    settings: { all: () => ({ master: 100, music: 100, effects: 100, background: 100, mute: false }) as never },
    sound: { buffer: () => undefined },
    where: files,
    name: 'gates',
    media: media as never,
    now: () => new Date(2026, 11, 9, 16, 5),
  })
  return {
    film,
    viewer,
    drawn,
    filmed,
    buffers,
    saved,
    cancelled: () => cancelled,
    tick: () => tick,
    loads: () => loads,
  }
}

test('a picture is the moment shown, drawn afresh and saved as a PNG named after the game, the time and the moment', async () => {
  const { film, drawn, saved, viewer } = standIn()
  await film.savePicture()
  expect(drawn).toEqual([130])
  expect(saved).toHaveLength(1)
  expect(saved[0]?.name).toBe('gates 2026-12-09 16-05 0-00.png')
  expect(saved[0]?.file.type).toBe('image/png')
  expect(await saved[0]?.file.text()).toBe('image/png at 130')
  expect(film.saved.get()).toBe('picture')
  // The replay stays as it was.
  expect(viewer.at.get().now).toBe(130)
})

test('the same seam: sandboxed, the picture goes to the host and only there', async () => {
  const { film, saved } = standIn({ sandboxed: true })
  await film.savePicture()
  expect(saved.map((one) => one.name)).toEqual(['gates 2026-12-09 16-05 0-00.png'])
})

test('a video is one frame a tick from the round start, the last its end, at 60 a second; then the replay is put back', async () => {
  const { film, filmed, saved, viewer, tick } = standIn({ ticks: 90 })
  viewer.command('play-or-pause')
  expect(viewer.mode.get()).toBe('paused')
  const making = film.saveVideo()
  expect(film.saving.get()).toEqual({ done: 0, all: 90 })
  await making
  expect(filmed).toHaveLength(90)
  expect(filmed[0]).toEqual({ at: 0, tick: 101 })
  expect(filmed.at(-1)).toEqual({ at: 89 / 60, tick: 190 })
  expect(saved.map((one) => [one.name, one.file.type])).toEqual([['gates 2026-12-09 16-05.mp4', 'video/mp4']])
  expect(film.saving.get()).toBeNull()
  expect(film.saved.get()).toBe('video')
  expect(viewer.at.get().now).toBe(130)
  expect(tick()).toBe(130)
  expect(viewer.mode.get()).toBe('paused')
})

test('a replay playing when the video starts plays on from where it was once the video is made', async () => {
  const { film, viewer } = standIn({ ticks: 60 })
  expect(viewer.mode.get()).toBe('playing')
  await film.saveVideo()
  expect(viewer.mode.get()).toBe('playing')
  expect(viewer.at.get().now).toBe(130)
})

test('Stop ends the video at once and saves nothing', async () => {
  const { film, filmed, saved, cancelled, viewer } = standIn({ ticks: 600, stopAfter: 20 })
  await film.saveVideo()
  expect(filmed.length).toBeLessThan(30)
  expect(cancelled()).toBe(1)
  expect(saved).toEqual([])
  expect(film.saving.get()).toBeNull()
  expect(film.saved.get()).toBeNull()
  expect(viewer.at.get().now).toBe(130)
})

test('Stop while the encoder still takes a frame ends the video there, with no more progress and no wait for a tick', async () => {
  const taking = Promise.withResolvers<void>()
  const taken = Promise.withResolvers<void>()
  const { film, filmed, saved, cancelled, viewer, tick } = standIn({
    ticks: 90,
    encoding: () => {
      taking.resolve()
      return taken.promise
    },
  })
  const progress: ReturnType<typeof film.saving.get>[] = []
  film.saving.listen((now) => void progress.push(now))
  const making = film.saveVideo()
  await taking.promise
  film.stop()
  // Timers fire in order, so this one fires first if the film still waits for a tick of its own.
  let waited = false
  setTimeout(() => (waited = true))
  taken.resolve()
  await making
  expect(progress).toEqual([{ done: 0, all: 90 }, null])
  expect(waited).toBe(false)
  expect(filmed).toHaveLength(1)
  expect(cancelled()).toBe(1)
  expect(saved).toEqual([])
  expect(film.saved.get()).toBeNull()
  expect(viewer.at.get().now).toBe(130)
  expect(tick()).toBe(130)
})

test('Stop while the encoder loads ends the video before one is started', async () => {
  const { film, filmed, saved, cancelled, tick } = standIn()
  const making = film.saveVideo()
  film.stop()
  await making
  expect(filmed).toEqual([])
  expect(cancelled()).toBe(0)
  expect(saved).toEqual([])
  expect(film.saving.get()).toBeNull()
  expect(tick()).toBe(130)
})

test('the film camera shows only where the browser can make the video', async () => {
  const { film } = standIn()
  expect(film.canVideo.get()).toBe(false)
  await film.check()
  expect(film.canVideo.get()).toBe(true)
})

test('the encoder is not loaded with the game: once, when a replay first shows its buttons, and never offline', async () => {
  const { film, loads } = standIn()
  expect(loads()).toBe(0)
  await film.check()
  await film.check()
  await film.savePicture()
  await film.saveVideo()
  expect(loads()).toBe(1)
  const away = standIn()
  const was = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true })
  try {
    await away.film.check()
  } finally {
    if (was) Object.defineProperty(globalThis, 'navigator', was)
    else Reflect.deleteProperty(globalThis, 'navigator')
  }
  expect(away.loads()).toBe(0)
  expect(away.film.canVideo.get()).toBe(false)
})

test.each([2, 4])('Stop between audio buffers cancels the export (at buffer %i of 4)', async (stopAudioAfter) => {
  const { film, buffers, cancelled, saved } = standIn({ ticks: 5, stopAudioAfter })
  const audio = class {
    length: number
    numberOfChannels = 2
    constructor({ length }: { length: number }) {
      this.length = length
    }
    getChannelData() {
      return new Float32Array(this.length)
    }
    copyFromChannel() {}
  }
  const context = class {
    async startRendering() {
      return new audio({ length: 4000 })
    }
  }
  const originals = { AudioBuffer: globalThis.AudioBuffer, OfflineAudioContext: globalThis.OfflineAudioContext }
  Object.assign(globalThis, { AudioBuffer: audio, OfflineAudioContext: context })
  try {
    await film.saveVideo()
    expect(buffers).toEqual([1024, 1024, 1024, 928].slice(0, stopAudioAfter))
    expect(cancelled()).toBe(1)
    expect(saved).toEqual([])
  } finally {
    Object.assign(globalThis, originals)
  }
})

test('a turn during finalization discards the completed bytes', async () => {
  const { film, saved } = standIn({ stopAtFinish: true })
  await film.saveVideo()
  expect(saved).toEqual([])
  expect(film.saved.get()).toBeNull()
})

test('CAM-52 a film consumes the game listener after every draw, including the last', async () => {
  const own = createSimulationHost()
  const pending: boolean[] = []
  const renderer = await testRenderer(own)
  const listen = () => listenFrom3D(renderer, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: 0 })
  const { film } = standIn({
    ticks: 3,
    own,
    draw() {
      pending.push(hasListener3D(own))
      listen()
    },
  })
  listen()
  await film.saveVideo()
  expect(pending).toEqual([false, false, false])
  expect(hasListener3D(own)).toBe(false)
})
