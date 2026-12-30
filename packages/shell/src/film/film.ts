import { flushSync } from 'svelte'
import { frameCopy } from '../film-layer/copy.ts'
import type { ShownFrame } from '../frames/shown.ts'
import { watchFrame } from '../film-layer/layout.ts'
import {
  type Ask,
  type HostPort,
  type SimulationHost,
  type Listener3D,
  takeListener3D,
  type Game,
  type Stage,
  type OpenStage,
  type State,
  secondsFromTicks,
  ticksPerSecond,
} from '@automataframework/core'
import { atom } from 'nanostores'
import type { Film } from '../host/host.ts'
import type { ReplayPort, Viewer } from '../replay/viewer.ts'
import type { Settings } from '../settings/settings.ts'
import { type AudioFiles, mixDown, sampleRate, soundPlan } from '../sound/mixdown.ts'
import { mix } from '../sound/sound.ts'
import { audioFrames, bitrateFor, fileName } from './plan.ts'

type Media = typeof import('./encode.ts')
/** The MP4 pieces of Mediabunny, loaded the first time a replay shows its buttons, never with the game. */
const loadMedia = (): Promise<Media> => import('./encode.ts')
/** How long "saved" shows. */
const savedFor = 2000

/** H.264 wants an even width and height: an odd canvas loses its last row or column of pixels. */
const even = (size: number): number => size - (size % 2)

export function createFilm<GameState>(parts: {
  own?: SimulationHost
  game: Game<GameState>
  session: { state(): NoInfer<State<GameState>>; replay(): ReplayPort | undefined }
  shown?: ShownFrame
  stage: Pick<Awaited<ReturnType<OpenStage>>, 'canvas' | 'draw'> & Partial<Pick<Stage, 'background'>>
  viewer: Viewer
  settings: { all(): Settings }
  sound: AudioFiles & { buffer(id: string): AudioBuffer | undefined }
  /** Where a saved file goes: the one seam for files. */
  deliver: HostPort['deliver']
  visible(): Promise<void>
  refused(reason: string): void
  /** The game's id, which starts each file's name. */
  name: string
  media?: () => Promise<Media>
  now?: () => Date
}): Film {
  const { stage, viewer, shown } = parts
  async function deliver(file: Blob, name: string) {
    const result = await parts.deliver(file, name)
    if (result.how !== 'refused') return true
    parts.refused(result.reason)
    return false
  }
  const media = parts.media ?? loadMedia
  const now = parts.now ?? (() => new Date())
  // Asked for when a replay first shows its buttons, and kept; asked for again only if that load failed.
  let asked: Promise<Media> | undefined
  const loaded = (): Promise<Media> =>
    (asked ??= media().catch((error: unknown) => {
      asked = undefined
      throw error
    }))
  /** Offline, with the encoder not loaded yet: no request is made and the film camera stays hidden. */
  const offline = (): boolean => asked === undefined && globalThis.navigator?.onLine === false
  const canVideo = atom(false)
  const saving = atom<{ done: number; all: number } | null>(null)
  const saved = atom<'video' | 'picture' | null>(null)
  let stopped = false
  let clear: ReturnType<typeof setTimeout> | undefined
  const draw = (): void => stage.draw(parts.game, parts.session.state())
  const savedGameOnly = atom(false)
  const say = (gameOnly: boolean, what: 'video' | 'picture'): void => {
    savedGameOnly.set(gameOnly)
    saved.set(what)
    clearTimeout(clear)
    clear = setTimeout(() => saved.set(null), savedFor)
  }

  /** Makes the video; null when Stop ended it. */
  async function film(
    port: ReplayPort,
    layout: ReturnType<typeof watchFrame>,
    frame: ReturnType<typeof frameCopy>,
  ): Promise<Blob | null> {
    const kit = await loaded()
    await stage.canvas.ownerDocument.fonts?.ready
    await frame.fit((width, height) => kit.canEncodeVideo('avc', { width, height, frameRate: ticksPerSecond }))
    if (stopped) return null
    const { width, height } = frame.canvas
    const output = new kit.Output({ format: new kit.Mp4OutputFormat(), target: new kit.BufferTarget() })

    const video = new kit.CanvasSource(frame.canvas, {
      codec: 'avc',
      quality: new kit.Quality({ bitrate: bitrateFor(width, height) }),
    })
    output.addVideoTrack(video, { frameRate: ticksPerSecond })
    const codec = await kit.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate })
    const sound = codec ? new kit.AudioBufferSource({ codec, quality: new kit.Quality('high') }) : undefined
    if (sound) output.addAudioTrack(sound)
    await output.start()
    const cancel = async (): Promise<null> => {
      await output.cancel()
      return null
    }

    const asks: Ask[][] = []
    const listeners: (Listener3D | undefined)[] = []
    if (parts.own) takeListener3D(parts.own)
    const all = port.last - port.first
    for (let done = 0; done < all; done += 1) {
      if (stopped) return cancel()
      // oxlint-disable-next-line no-await-in-loop -- wait for visibility before stepping
      await layout.visible()
      if (stopped) return cancel()
      port.step()
      asks.push(port.drain(true))
      shown?.film()
      flushSync()
      // oxlint-disable-next-line no-await-in-loop -- layout must reflect this tick before drawing
      await layout.ready()
      if (stopped) return cancel()
      draw()
      if (parts.own) listeners.push(takeListener3D(parts.own))
      frame.copy()
      // oxlint-disable-next-line no-await-in-loop -- one frame at a time, as the encoder takes them
      await video.add(secondsFromTicks(done), secondsFromTicks(1))
      if (stopped) return cancel()
      saving.set({ done: done + 1, all })
      // WebKit reuses the first canvas snapshot within a task. Yield between ticks so every frame is distinct.
      // oxlint-disable-next-line no-await-in-loop
      if (done + 1 < all) await new Promise((wait) => setTimeout(wait))
    }
    if (stopped) return cancel()
    const levels = mix(parts.settings.all(), { playing: true, hidden: false })
    if (sound) {
      const audio = await mixDown(
        soundPlan(asks, levels, listeners, parts.sound),
        parts.sound.buffer,
        all,
        parts.sound,
        levels,
      )
      for (const { start, length } of audioFrames(codec === 'aac' ? 'aac' : 'opus', sampleRate, audio.length)) {
        if (stopped) return cancel()
        const part = new AudioBuffer({ length, sampleRate, numberOfChannels: audio.numberOfChannels })
        for (let channel = 0; channel < audio.numberOfChannels; channel++)
          audio.copyFromChannel(part.getChannelData(channel), channel, start)
        // oxlint-disable-next-line no-await-in-loop -- the source timestamps buffers in order and applies backpressure
        await sound.add(part)
      }
    }
    if (stopped) return cancel()
    await output.finalize()
    return new Blob([output.target.buffer as ArrayBuffer], { type: 'video/mp4' })
  }

  return {
    shown,
    savedGameOnly,
    canVideo,
    saving,
    saved,
    async check(): Promise<void> {
      if (offline()) {
        canVideo.set(false)
        return
      }
      const { width, height } = stage.canvas
      const size = { width: even(width), height: even(height), frameRate: ticksPerSecond }
      canVideo.set(
        await loaded()
          .then((kit) => kit.canEncodeVideo('avc', size))
          .catch(() => false),
      )
    },
    async saveVideo(): Promise<void> {
      const port = parts.session.replay()
      if (!port || saving.get()) return
      const was = { now: viewer.at.get().now, playing: viewer.mode.get() === 'playing' }
      if (was.playing) viewer.command('play-or-pause')
      stopped = false
      saved.set(null)
      const layout = watchFrame(
        stage.canvas,
        () => {
          stopped = true
        },
        parts.visible,
      )
      const gameOnly = parts.settings.all().saveGameOnly
      shown?.keep(port.first)
      saving.set({ done: 0, all: port.last - port.first })
      try {
        port.seek(port.first)
        port.drain(false)
        shown?.reset()
        flushSync()
        // Measure after the live shake has released its canvas scale.
        const frame = frameCopy(stage, gameOnly, true)
        const made = await film(port, layout, frame)
        if (stopped) return
        if (made && (await deliver(made, fileName(parts.name, now(), 'mp4')))) say(gameOnly, 'video')
      } catch (error) {
        console.warn('The video could not be made, so nothing was saved.', error)
      } finally {
        layout.destroy()
        viewer.command('go-to', was.now)
        shown?.reset()
        saving.set(null)
        flushSync()
        shown?.restore()
        flushSync()
        stage.canvas.parentElement?.querySelector<HTMLElement>('.film-video')?.focus({ preventScroll: true })
        if (was.playing) viewer.command('play-or-pause')
      }
    },
    async savePicture(): Promise<void> {
      if (saving.get()) return
      if (stage.canvas.ownerDocument.fonts?.status === 'loading') await stage.canvas.ownerDocument.fonts.ready
      flushSync()
      const { first, now: at } = viewer.at.get()
      // Drawn afresh and copied at once: a canvas the GPU draws keeps its picture only until the frame is shown.
      const gameOnly = parts.settings.all().saveGameOnly
      const still = frameCopy(stage, gameOnly, false)
      draw()
      still.copy()
      const picture = await new Promise<Blob | null>((done) => still.canvas.toBlob(done, 'image/png'))
      if (!picture) return
      if (await deliver(picture, fileName(parts.name, now(), 'png', at - first))) say(gameOnly, 'picture')
    },
    stop: (): void => void (stopped = true),
  }
}
