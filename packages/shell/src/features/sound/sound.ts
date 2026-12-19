import { type Context, type Feedback, takeFeedback, takeBuzzes, takePopupDetails } from '@automataframework/core'
import { createAudio } from '@automataframework/core/browser'
import type { Settings } from '../settings/settings.ts'

type Sliders = Pick<Settings, 'master' | 'music' | 'effects' | 'background' | 'mute'>
/** Under a pause or a menu, music and background sound play at this share of their gain: about 10 dB down. */
const offPlay = 0.3
/** A sound file slower than this does not hold the game up: it plays from when it arrives, as the game asks again. */
const longestWait = 6000
/** The name of the time it took to play a frame's list. */
const timing = 'automata sound'
type SoundNow = ReturnType<ReturnType<typeof createAudio>['state']>
const silent: SoundNow = { time: 0, tracks: { music: [], background: [] }, effects: 0 }

/** How many decibels the sliders span, from 5 up to 100; 0 is silence. */
const range = 40

/**
 * The gain a slider from 0 to 100 gives. Ears hear loudness by ratio, not by amount, so each step of the slider is the
 * same change in decibels (2 dB a step of 5): half way is 20 dB down, which sounds about half as loud. 0 is silent.
 */
export function loudness(slider: number): number {
  return slider <= 0 ? 0 : 10 ** ((range / 20) * (Math.min(100, slider) / 100 - 1))
}

/**
 * What each bus is set to: the sliders, music and background sound lower off play, and nothing at all muted or while
 * the page is hidden.
 */
export function mix(sliders: Sliders, now: { playing: boolean; hidden: boolean }) {
  const share = now.playing ? 1 : offPlay
  return {
    master: loudness(sliders.master),
    music: loudness(sliders.music) * share,
    effects: loudness(sliders.effects),
    background: loudness(sliders.background) * share,
    mute: sliders.mute || now.hidden,
  }
}

/**
 * The sound mixer, buzzes and a game's pop-ups. Loads the game's sounds, and each frame plays what the game asked for
 * with `playSound` (and buzzes, and shows its `popup`s): the update only writes them in lists (Event Queue). Gives
 * back what the shell reads, or a mixer that plays nothing where there is no Web Audio.
 */
export function connectSound(parts: {
  /** The game's own context: its lists of sounds, buzzes and pop-ups. */
  own: Context
  settings: { get(): Settings; subscribe(listener: (all: Settings) => void): () => void }
  sounds: { id: string; path: string }[]
  read(path: string): Promise<Blob>
  /** Each sound file as it arrives, for the loading screen. */
  arrived(path: string): void
  /** The page and the device let the game buzz. */
  canBuzz: boolean
  feedback(items: Feedback[]): void
  popup(word: string, player?: number): void
}) {
  let audio: ReturnType<typeof createAudio> | undefined
  try {
    audio = createAudio()
  } catch {
    // A browser with no Web Audio plays the game without sound.
  }
  const now = { playing: false, hidden: false }
  const apply = (): void => {
    if (!audio) return
    const levels = mix(parts.settings.get(), now)
    audio.setGain('master', levels.master)
    audio.setGain('music', levels.music)
    audio.setGain('effects', levels.effects)
    audio.setGain('background', levels.background)
    audio.mute(levels.mute)
  }
  parts.settings.subscribe(apply)
  const all = Promise.all(
    parts.sounds.map(async (sound) => {
      try {
        await audio?.load(sound.id, await (await parts.read(sound.path)).arrayBuffer())
      } catch {
        // A sound that will not load is a quiet sound; the game plays on.
      } finally {
        parts.arrived(sound.path)
      }
    }),
  )
  return {
    loaded: Promise.race([all, new Promise((done) => setTimeout(done, longestWait))]),
    /** A loaded sound's own samples, for a saved video of a replay. */
    buffer: (id: string): AudioBuffer | undefined => audio?.buffer(id),
    /** Once a frame: plays the sounds, buzzes and pop-ups the game asked for. None of them while hidden. */
    frame(): void {
      const items = takeFeedback(parts.own)
      const buzzes = takeBuzzes(parts.own)
      const popups = takePopupDetails(parts.own)
      const began = performance.now()
      audio?.playQueued(parts.own)
      // Named, so a test or the browser's own tools can time it; only the newest is kept, an observer hears every one.
      performance.clearMeasures(timing)
      performance.measure(timing, { start: began })
      if (now.hidden) return
      if (items.length) parts.feedback(items)
      const longest = Math.max(0, ...buzzes)
      if (longest > 0 && parts.canBuzz && parts.settings.get().buzz) globalThis.navigator?.vibrate?.(longest)
      for (const { word, player } of popups) parts.popup(word, player)
    },
    playing(on: boolean): void {
      now.playing = on
      apply()
    },
    hidden(on: boolean): void {
      now.hidden = on
      apply()
    },
    gain: (bus: string): number => audio?.gain(bus) ?? 0,
    played: (): number => audio?.played() ?? 0,
    /** What plays now: each bus's tracks with their own level, and the count of effects playing. */
    state: (): SoundNow => audio?.state() ?? silent,
  }
}
