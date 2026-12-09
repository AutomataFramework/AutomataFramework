import type { Ask, Game, State } from '@automataframework/core'
import { atom } from 'nanostores'
import type { Files, Film } from '../host/host.ts'
import type { ReplayPort, Viewer } from '../replay/viewer.ts'
import type { Settings } from '../settings/settings.ts'
import { mix } from '../sound/sound.ts'
import { bitrateFor, fileName, soundPlan } from './plan.ts'

type Media = typeof import('mediabunny')
/** Mediabunny is loaded the first time a replay shows its buttons, never with the game. */
const loadMedia = (): Promise<Media> => import('mediabunny')
/** The sample rate of a video's sound. */
const rate = 48_000
/** How many frames are made between two looks at the page, so the bar moves and Stop can be pressed. */
const framesAWait = 4
/** How long "saved" shows. */
const savedFor = 2000

/** H.264 wants an even width and height: an odd canvas loses its last row or column of pixels. */
const even = (size: number): number => size - (size % 2)

/** The round's sounds, each at its tick, mixed down for its video (`soundPlan` says where each goes). */
async function mixSounds(
  plan: ReturnType<typeof soundPlan>,
  buffer: (id: string) => AudioBuffer | undefined,
  ticks: number,
) {
  const audio = new OfflineAudioContext(2, Math.max(1, Math.ceil((ticks / 60) * rate)), rate)
  for (const played of plan) {
    const samples = buffer(played.id)
    if (!samples) continue
    const source = new AudioBufferSourceNode(audio, { buffer: samples, loop: played.loop })
    const gain = new GainNode(audio, { gain: played.fadeIn ? 0 : played.volume })
    if (played.fadeIn) gain.gain.linearRampToValueAtTime(played.volume, played.at + 1.5)
    if (played.stop !== undefined) {
      gain.gain.setValueAtTime(played.volume, played.stop)
      gain.gain.linearRampToValueAtTime(0, played.stop + 1.5)
      source.stop(played.stop + 1.5)
    }
    source.connect(gain).connect(audio.destination)
    source.start(played.at)
  }
  return audio.startRendering()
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
  /** The game keeps its rounds to watch again: its film's encoder is loaded with it, so a video saves offline too. */
  keepsRounds?: boolean
  media?: () => Promise<Media>
  now?: () => Date
}): Film {
  const { stage, viewer } = parts
  const media = parts.media ?? loadMedia
  const now = parts.now ?? (() => new Date())
  // Asked for once, as the game starts: a game played offline after it has loaded still makes its videos.
  const early = parts.keepsRounds === true ? media() : undefined
  void early?.catch(() => {})
  const loaded = (): Promise<Media> => early ?? media()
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
    const odd = width !== even(width) || height !== even(height)
    const video = new kit.CanvasSource(stage.canvas, {
      codec: 'avc',
      quality: new kit.Quality({ bitrate: bitrateFor(width, height) }),
      ...(odd ? { transform: { width: even(width), height: even(height), fit: 'fill' as const } } : {}),
    })
    output.addVideoTrack(video, { frameRate: 60 })
    const codec = await kit.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: rate })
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
      // oxlint-disable-next-line no-await-in-loop -- one frame at a time, as the encoder takes them
      await video.add(done / 60, 1 / 60)
      saving.set({ done: done + 1, all })
      // oxlint-disable-next-line no-await-in-loop
      if (done % framesAWait === 0) await new Promise((wait) => setTimeout(wait))
    }
    if (stopped) return cancel()
    const levels = mix(parts.settings.all(), { playing: true, hidden: false })
    if (sound) await sound.add(await mixSounds(soundPlan(asks, levels), parts.sound.buffer, all))
    await output.finalize()
    return new Blob([output.target.buffer as ArrayBuffer], { type: 'video/mp4' })
  }

  return {
    canVideo,
    saving,
    saved,
    async check(): Promise<void> {
      const { width, height } = stage.canvas
      const size = { width: even(width), height: even(height), frameRate: 60 }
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
      // Drawn afresh and taken at once: a canvas the GPU draws keeps its picture only until the frame is shown.
      draw()
      const picture = await new Promise<Blob | null>((done) => stage.canvas.toBlob(done, 'image/png'))
      if (!picture) return
      await parts.where.saveFile(picture, fileName(parts.name, now(), 'png', at - first))
      say('picture')
    },
    stop: (): void => void (stopped = true),
  }
}
