import {
  simulationOf,
  type SimulationHost,
  type SoundFile,
  type AudioBusLayout,
  type Popup,
  type Feedback,
  type Heard,
  type HostPort,
  takeFeedback,
  takeBuzzes,
  takeSounds,
  takePopupDetails,
} from '@automataframework/core'
import { createAudio, previewPage } from '@automataframework/core/browser'
import type { Settings } from '../settings/settings.ts'

type Sliders = Pick<Settings, 'master' | 'music' | 'effects' | 'background' | 'mute'>
/** Under a pause or a menu, music and background sound play at this share of their gain: about 10 dB down. */
const offPlay = 0.3
/** A sound file slower than this does not hold the game up: it plays from when it arrives, as the game asks again. */
const longestWait = 6000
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

/** Loads the game's sounds and drains its queues each frame, even without Web Audio. */
export function connectSound(parts: {
  own: SimulationHost
  settings: { get(): Settings; subscribe(listener: (all: Settings) => void): () => void }
  definitions?: SoundFile[]
  layout?: AudioBusLayout | undefined
  sounds: { id: string; path: string }[]
  read(path: string): Promise<Blob>
  /** Each sound file as it arrives, for the loading screen. */
  arrived(path: string): void
  /** The page and the device let the game buzz. */
  canBuzz: boolean
  haptic?: HostPort['haptic']
  heard?(items: Heard[]): void
  feedback(items: Feedback[]): void
  popup(item: Popup): void
}) {
  let audio: ReturnType<typeof createAudio> | undefined
  try {
    audio = createAudio(parts.layout)
  } catch {
    // A browser with no Web Audio plays the game without sound.
  }
  const now = { playing: false, hidden: false }
  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV)
    previewPage(parts.own).quieter = (name) =>
      !now.playing && (name === 'music' || name === 'background') ? offPlay : 1
  const apply = (): void => {
    if (!audio) return
    const levels = mix(parts.settings.get(), now)
    audio.settings(levels)
    audio.mute(levels.mute)
  }
  parts.settings.subscribe(apply)
  const all = Promise.all([
    ...(parts.definitions ?? []).map((sound) => audio?.define(sound).catch(() => {})),
    ...parts.sounds.map(async (sound) => {
      try {
        await audio?.load(sound.id, await (await parts.read(sound.path)).arrayBuffer())
      } catch {
        // A sound that will not load is a quiet sound; the game plays on.
      } finally {
        parts.arrived(sound.path)
      }
    }),
  ])
  return {
    loaded: Promise.race([all, new Promise((done) => setTimeout(done, longestWait))]),
    definitions: parts.definitions,
    layout: parts.layout,
    /** A loaded sound's own samples, for a saved video of a replay. */
    buffer: (id: string): AudioBuffer | undefined => audio?.buffer(id),
    /** Once a frame: plays the sounds, buzzes and pop-ups the game asked for. None of them while hidden. */
    frame(): void {
      const simulation = simulationOf(parts.own)
      const items = takeFeedback(simulation)
      const buzzes = takeBuzzes(simulation, 'standalone')
      const popups = takePopupDetails(simulation)
      const began = performance.now()
      const heard = audio ? audio.playQueued(simulation, parts.own) : undefined
      if (!audio) takeSounds(simulation)
      if (!now.hidden && heard?.length) parts.heard?.(heard)
      // Named, so a test or the browser's own tools can time it; only the newest is kept, an observer hears every one.
      performance.clearMeasures(timing)
      performance.measure(timing, { start: began })
      if (now.hidden) return
      if (items.length) parts.feedback(items)
      if (parts.canBuzz && parts.settings.get().buzz) {
        for (const item of items) {
          if (item.type === 'rumble' && item.phone !== false)
            parts.haptic?.({ strength: item.strength, milliseconds: item.milliseconds })
        }
        const longest = Math.max(0, ...buzzes)
        if (longest) parts.haptic?.({ strength: 1, milliseconds: longest })
      }
      for (const item of popups) parts.popup(item)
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
