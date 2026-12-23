import { simulationOf } from '@automataframework/core'
import type { Action, Bindings, SimulationHost, CueSide } from '@automataframework/core'
import { takeCues } from '@automataframework/core/browser'
import { type ReadableAtom, computed } from 'nanostores'
import type { Events } from '../events/bus.ts'
import type { PresetName, SettingName, Settings, TouchPlace } from '../settings/settings.ts'
import { loudness } from '../sound/sound.ts'
import { type Speaker, browserSpeaker, createSpeech } from '../sound/speech.ts'
import { createNarrator } from './narrate.ts'
import { presetChanges } from './presets.ts'
import { type Tone, createTones } from './tones.ts'

export function drainCues(own: SimulationHost) {
  return takeCues(simulationOf(own))
}
/** What the screens see of the Accessibility parts. */
export type Access = {
  say(words: string): void
  /** The presets that are on. */
  presets: ReadableAtom<PresetName[]>
  setPreset(name: PresetName, on: boolean): void
  /** Every action back on the controls file's keys, buttons and clicks. */
  putControlsBack(): void
  /** The player moves the focus (by `move` now, else by the browser next, as Tab does), so where it lands ticks. */
  navigated(move?: () => void): void
}

/**
 * The Accessibility parts around a game: the presets, a game's cues shown as words and played as a sound, the sound
 * cues on the screens, and the menus read aloud. Each follows its setting as it changes (Observer).
 */
export function createAccess(parts: {
  /** The game's own context, whose cues these parts take. */
  own: SimulationHost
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
  /** The page has the readable font, so Help seeing may turn its letters on. */
  readableFont: boolean
  root: HTMLElement
  events: Events
  notice: ReadableAtom<string>
  word(name: string, inputs?: Record<string, string>): string
  shown?: import('../frames/shown.ts').ShownFrame
  speaker?: Speaker
}): Access & { clear(): void; captions(): void } {
  const silent = () => parts.shown?.clock.filming()
  const { settings, events } = parts
  const now = (): Settings => settings.store.get()
  const tones = createTones(() => {
    const all = now()
    return all.soundCues && !all.mute ? loudness(all.master) * loudness(all.effects) : 0
  })
  const tone = (which: Tone, side?: CueSide): void => {
    if (!silent() && now().soundCues) tones.play(which, side)
  }
  const speech = createSpeech(parts.speaker ?? browserSpeaker(), () => now().language)
  events.on('say', ({ words, kind }) => {
    if (!silent() && now().narrateGame) speech.say(words, kind)
  })
  const show = (words: string, side: CueSide | undefined) => events.emit('cue', { words, side })
  const narrator = createNarrator({
    root: parts.root,
    on: () => !silent() && now().narrate,
    say: (words) => speech.say(words, 'menu'),
    word: parts.word,
  })

  events.on('screen', () => narrator.opened())
  events.on('send', (event) => tone(event === 'back' ? 'back' : 'press'))
  // Only the player moving the focus by keys or a pad ticks, never a screen taking it on opening, or a tap. The input
  // arms the tick (a dirty flag); the next focus change, the key's end or a new screen uses it up.
  let armed = false
  globalThis.addEventListener?.(
    'focusin',
    (event) => {
      const part = event.target as Element
      const moved = armed && parts.root.contains(part) && part.matches?.(':focus-visible')
      armed = false
      if (moved) tone('move')
    },
    { capture: true },
  )
  globalThis.addEventListener?.('keyup', () => (armed = false), { capture: true })
  events.on('screen', () => (armed = false))
  parts.notice.subscribe((words) => {
    if (!words) return
    tone('notice')
    narrator.say(words)
  })

  // A game's cues, taken once a frame: shown as words, played as a sound, and read aloud, as each is turned on.
  const frame = (): void => {
    for (const cue of drainCues(parts.own)) {
      const words = parts.word(cue.words)
      if (now().captions) show(words, cue.side)
      tone('cue', cue.side)
      events.emit('say', { words, kind: 'game' })
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)

  return {
    captions() {
      for (const cue of drainCues(parts.own)) if (now().captions) show(parts.word(cue.words), cue.side)
    },
    clear() {
      speech.stop()
    },
    say: (words) => {
      if (!silent()) narrator.say(words)
    },
    presets: computed(settings.store, (all) => all.presets),
    setPreset(name, on): void {
      const changes = presetChanges(name, on, {
        now: now(),
        start: settings.starting(),
        actions: parts.actions,
        places: parts.places(),
        readable: parts.readableFont,
      })
      for (const [key, value] of Object.entries(changes)) settings.set(key as SettingName, value as never)
    },

    putControlsBack: () => settings.set('bindings', settings.defaultBindings()),
    navigated(move): void {
      armed = true
      if (!move) return
      move()
      armed = false
    },
  }
}
