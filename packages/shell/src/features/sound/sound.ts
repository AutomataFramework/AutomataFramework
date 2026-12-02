import { type Context, takeBuzzes, takePopups } from '@automataframework/core'
import { createAudio } from '@automataframework/core/browser'
import type { Settings } from '../settings/settings.ts'

type Sliders = Pick<Settings, 'master' | 'music' | 'effects' | 'mute'>
/** Under a pause or a menu, music plays at this share of its slider. */
const offPlay = 0.3

/** What each bus is set to: the sliders, music lower off play, and nothing at all muted or while the page is hidden. */
export function mix(sliders: Sliders, now: { playing: boolean; hidden: boolean }) {
  return {
    master: sliders.master / 100,
    music: (sliders.music / 100) * (now.playing ? 1 : offPlay),
    effects: sliders.effects / 100,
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
  popup(word: string): void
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
    audio.mute(levels.mute)
  }
  parts.settings.subscribe(apply)
  const loaded = Promise.all(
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
    loaded,
    /** Once a frame: plays the sounds, buzzes and pop-ups the game asked for. None of them while hidden. */
    frame(): void {
      const buzzes = takeBuzzes(parts.own)
      const popups = takePopups(parts.own)
      audio?.playQueued(parts.own)
      if (now.hidden) return
      const longest = Math.max(0, ...buzzes)
      if (longest > 0 && parts.canBuzz && parts.settings.get().buzz) globalThis.navigator?.vibrate?.(longest)
      for (const word of popups) parts.popup(word)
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
  }
}
