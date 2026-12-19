import { type Ask, type Game, type State, secondsFromTicks, ticksPerSecond } from '@automataframework/core'
import { atom } from 'nanostores'
import type { Files, Film } from '../host/host.ts'
import type { ReplayPort, Viewer } from '../replay/viewer.ts'
import type { Settings } from '../settings/settings.ts'
import { mixDown, sampleRate, soundPlan } from '../sound/mixdown.ts'
import { mix } from '../sound/sound.ts'
import { bitrateFor, fileName } from './plan.ts'

type Media = typeof import('./encode.ts')
/** The MP4 pieces of Mediabunny, loaded the first time a replay shows its buttons, never with the game. */
const loadMedia = (): Promise<Media> => import('./encode.ts')
/** How long "saved" shows. */
const savedFor = 2000

/** H.264 wants an even width and height: an odd canvas loses its last row or column of pixels. */
const even = (size: number): number => size - (size % 2)

/**
 * A plain 2D canvas that the stage's canvas is copied into, in the same task as it is drawn. Read straight from a
 * canvas the GPU draws, WebKit gives a video frame upside down; a copy drawn with `drawImage` is the right way up.
 */
function plainCanvas(like: HTMLCanvasElement, width: number, height: number) {
  const canvas = like.ownerDocument.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const pen = canvas.getContext('2d')
  return { canvas, copy: (): void => pen?.drawImage(like, 0, 0) }
}

/**
 * The film: saves the replay the viewer shows as a picture of its moment, or its whole round as a video, through the
 * one seam for files. A video steps the round from its first tick, one frame a tick at 60 a second, drawn by the
 * stage onto its own canvas (so no HUD, cross or bar), with the round's sounds mixed in; then the replay is put back
 * where it was, playing or paused.
 */
export function createFilm<GameState>(parts: {
  game: Game<GameState>
  session: { state(): NoInfer<State<GameState>>; replay(): ReplayPort | undefined }
  stage: { canvas: HTMLCanvasElement; draw(game: NoInfer<Game<GameState>>, state: NoInfer<State<GameState>>): void }
  viewer: Viewer
  settings: { all(): Settings }
  sound: { buffer(id: string): AudioBuffer | undefined }
  /** Where a saved file goes: the one seam for files. */
  where: Files
  /** The game's id, which starts each file's name. */
  name: string
  media?: () => Promise<Media>
  now?: () => Date
}): Film {
  const { stage, viewer } = parts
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
  const say = (what: 'video' | 'picture'): void => {
    saved.set(what)
    clearTimeout(clear)
    clear = setTimeout(() => saved.set(null), savedFor)
  }

  /** Makes the video; null when Stop ended it. */
  async function film(port: ReplayPort): Promise<Blob | null> {
    const kit = await loaded()
    const [width, height] = [stage.canvas.width, stage.canvas.height]
    const output = new kit.Output({ format: new kit.Mp4OutputFormat(), target: new kit.BufferTarget() })
    const frame = plainCanvas(stage.canvas, even(width), even(height))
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
    port.seek(port.first)
    port.drain(false)
    const asks: Ask[][] = []
    const all = port.last - port.first
    for (let done = 0; done < all; done += 1) {
      if (stopped) return cancel()
      port.step()
      asks.push(port.drain(false))
      draw()
      frame.copy()
      // oxlint-disable-next-line no-await-in-loop -- one frame at a time, as the encoder takes them
      await video.add(secondsFromTicks(done), secondsFromTicks(1))
      saving.set({ done: done + 1, all })
      // WebKit reuses the first canvas snapshot within a task. Yield between ticks so every frame is distinct.
      // oxlint-disable-next-line no-await-in-loop
      if (done + 1 < all) await new Promise((wait) => setTimeout(wait))
    }
    if (stopped) return cancel()
    const levels = mix(parts.settings.all(), { playing: true, hidden: false })
    if (sound) {
      const audio = await mixDown(soundPlan(asks, levels), parts.sound.buffer, all)
      // Linux WebKit repeats the input timestamp across packets from one buffer. Feed one codec frame
      // at a time so each has its own timestamp (AAC-LC uses 1024 samples, Opus defaults to 20 ms).
      const frames = codec === 'aac' ? 1024 : sampleRate / 50
      for (let start = 0; start < audio.length; start += frames) {
        if (stopped) return cancel()
        const length = Math.min(frames, audio.length - start)
        const part = new AudioBuffer({ length, sampleRate, numberOfChannels: audio.numberOfChannels })
        for (let channel = 0; channel < audio.numberOfChannels; channel++)
          audio.copyFromChannel(part.getChannelData(channel), channel, start)
        // oxlint-disable-next-line no-await-in-loop -- the source timestamps buffers in order and applies backpressure
        await sound.add(part)
      }
    }
    await output.finalize()
    return new Blob([output.target.buffer as ArrayBuffer], { type: 'video/mp4' })
  }

  return {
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
      saving.set({ done: 0, all: port.last - port.first })
      try {
        const made = await film(port)
        if (made) await parts.where.saveFile(made, fileName(parts.name, now(), 'mp4'))
        if (made) say('video')
      } catch (error) {
        console.warn('The video could not be made, so nothing was saved.', error)
      } finally {
        saving.set(null)
        viewer.command('go-to', was.now)
        if (was.playing) viewer.command('play-or-pause')
      }
    },
    async savePicture(): Promise<void> {
      if (saving.get()) return
      const { first, now: at } = viewer.at.get()
      // Drawn afresh and copied at once: a canvas the GPU draws keeps its picture only until the frame is shown.
      const still = plainCanvas(stage.canvas, stage.canvas.width, stage.canvas.height)
      draw()
      still.copy()
      const picture = await new Promise<Blob | null>((done) => still.canvas.toBlob(done, 'image/png'))
      if (!picture) return
      await parts.where.saveFile(picture, fileName(parts.name, now(), 'png', at - first))
      say('picture')
    },
    stop: (): void => void (stopped = true),
  }
}
