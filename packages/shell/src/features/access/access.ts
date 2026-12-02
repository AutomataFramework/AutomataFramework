import type { Action, Bindings, Context, CueSide } from '@automataframework/core'
import { takeCues } from '@automataframework/core/browser'
import { type ReadableAtom, atom, computed } from 'nanostores'
import type { Events } from '../bus/bus.ts'
import type { PresetName, SettingName, Settings, TouchPlace } from '../settings/settings.ts'
import { type Speaker, browserSpeaker, createNarrator } from './narrate.ts'
import { presetChanges } from './presets.ts'
import { type Tone, createTones } from './tones.ts'

/** One cue shown as words: what it says, and the side it came from. */
export type Caption = { id: number; words: string; side: CueSide | undefined }

/** What the screens see of the Accessibility parts. */
export type Access = {
  /** The presets that are on. */
  presets: ReadableAtom<PresetName[]>
  setPreset(name: PresetName, on: boolean): void
  /** The cues showing as words now, newest last. */
  captions: ReadableAtom<Caption[]>
  /** Every action back on the controls file's keys, buttons and clicks. */
  putControlsBack(): void
}

/** A caption stays this long, so a slow reader can read it. */
const captionMs = 4000
const mostCaptions = 3

/**
 * The Accessibility parts around a game: the presets, a game's cues shown as words and played as a sound, the sound
 * cues on the screens, and the menus read aloud. Each follows its setting as it changes (Observer).
 */
export function createAccess(parts: {
  /** The game's own context, whose cues these parts take. */
  own: Context
  settings: {
    store: ReadableAtom<Settings>
    get<Key extends SettingName>(name: Key): Settings[Key]
    set<Key extends SettingName>(name: Key, value: Settings[Key]): void
    starting(): Settings
    defaultBindings(): Bindings[]
  }
  actions: Action[]
  /** Where the on-screen controls sit now. */
  places(): TouchPlace[]
  root: HTMLElement
  events: Events
  notice: ReadableAtom<string>
  word(name: string): string
  speaker?: Speaker
}): Access {
  const { settings, events } = parts
  const now = (): Settings => settings.store.get()
  const tones = createTones(() => {
    const all = now()
    return all.soundCues && !all.mute ? (all.master / 100) * (all.effects / 100) : 0
  })
  const tone = (which: Tone, side?: CueSide): void => {
    if (now().soundCues) tones.play(which, side)
  }
  const narrator = createNarrator({
    root: parts.root,
    on: () => now().narrate,
    language: () => now().language,
    word: parts.word,
    speaker: parts.speaker ?? browserSpeaker(),
  })

  events.on('screen', () => narrator.opened())
  events.on('send', (event) => tone(event === 'back' ? 'back' : 'press'))
  // Moving the focus by keys or a pad ticks; a tap or a click does not, as it already presses.
  parts.root.addEventListener('focusin', (event) => {
    if ((event.target as Element).matches?.(':focus-visible')) tone('move')
  })
  parts.notice.subscribe((words) => {
    if (!words) return
    tone('notice')
    narrator.say(words)
  })

  const captions = atom<Caption[]>([])
  let next = 0
  const show = (words: string, side: CueSide | undefined): void => {
    const id = (next += 1)
    captions.set([...captions.get(), { id, words, side }].slice(-mostCaptions))
    setTimeout(() => captions.set(captions.get().filter((one) => one.id !== id)), captionMs)
  }
  // A game's cues, taken once a frame: shown as words, played as a sound, and read aloud, as each is turned on.
  const frame = (): void => {
    for (const cue of takeCues(parts.own)) {
      const words = parts.word(cue.words)
      if (now().captions) show(words, cue.side)
      tone('cue', cue.side)
      narrator.say(words)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)

  return {
    presets: computed(settings.store, (all) => all.presets),
    setPreset(name, on): void {
      const changes = presetChanges(name, on, {
        now: now(),
        start: settings.starting(),
        actions: parts.actions,
        places: parts.places(),
      })
      for (const [key, value] of Object.entries(changes)) settings.set(key as SettingName, value as never)
    },
    captions,
    putControlsBack: () => settings.set('bindings', settings.defaultBindings()),
  }
}
