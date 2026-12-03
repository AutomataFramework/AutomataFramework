import type { Action, Bindings, createSaves } from '@automataframework/core'
import { type ReadableAtom, atom, computed } from 'nanostores'
import type { Events } from '../bus/bus.ts'
import type { Credits } from '../formats/formats.ts'
import type { Host } from '../host/host.ts'
import type { Parts } from '../parts/parts.ts'
import { readPath } from '../hud/read-path.ts'
import type { Access } from '../access/access.ts'
import { keyName, mouseWord, padName, setTap } from '../remap/remap.ts'
import type { SettingName, Settings } from '../settings/settings.ts'
import type { Look } from '../theme/default.ts'
import type { createTouchState } from '../touch-controls/state.ts'

const arrowKeys = 'ArrowLeft,ArrowRight,ArrowUp,ArrowDown'

type SettingsApi = {
  store: ReadableAtom<Settings>
  get<Key extends SettingName>(name: Key): Settings[Key]
  set<Key extends SettingName>(name: Key, value: Settings[Key]): void
}

/** The Facade the screens see: one object over the settings, the saves, the remapping and the on-screen controls. */
export function makeHost(parts: {
  settings: SettingsApi
  words: { word(name: string, inputs?: Record<string, unknown>): string }
  events: Events
  look: Look
  lookAt(palette: number): Look
  readableFont: boolean
  languages: string[]
  actions: Action[]
  saves: ReturnType<typeof createSaves>
  session: { hasSave: ReadableAtom<boolean>; savesChanged: ReadableAtom<number> }
  navigator: {
    notice: ReadableAtom<string>
    canSkip: ReadableAtom<boolean>
    noteKeyboard(on?: boolean): void
    settleFocus(): void
  }
  capture: { capturing: ReturnType<typeof atom<string | null>> }
  touch: ReturnType<typeof createTouchState>
  touchInput(action: string, value: boolean | [number, number]): void
  credits(): Credits | undefined
  access: Access
  assetUrl(id: string): string | undefined
  parts: Parts
  fullscreen: Host['fullscreen']
  sideways: Host['sideways']
  sharpScreen: boolean
  canBuzz: boolean
}): Host {
  const { settings, actions, saves, touch } = parts
  // A new function whenever the language changes, so every word on the screens is asked for again.
  const language = computed(settings.store, (all) => all.language)
  const t = computed(language, () => (name: string, inputs?: Record<string, unknown>) => parts.words.word(name, inputs))
  const width = atom(0)
  const tappable = actions.some((action) => action.canTap === true)
  return {
    t,
    settings: settings.store,
    set: (name, value) => settings.set(name, value),
    send: (event) => parts.events.emit('send', event),
    hasSave: parts.session.hasSave,
    languages: parts.languages,
    look: parts.look,
    lookAt: parts.lookAt,
    readableFont: parts.readableFont,
    stageWidth: width,
    setStageWidth: (w) => width.set(w),
    noteKeyboard: (on) => parts.navigator.noteKeyboard(on),
    settleFocus: () => parts.navigator.settleFocus(),
    notice: parts.navigator.notice,
    canSkip: parts.navigator.canSkip,
    savesChanged: parts.session.savesChanged,
    saves: (paths) =>
      (['auto', '1', '2', '3'] as const).map((s) => {
        const found = saves.list().find((row) => row.slot === s)
        const read = found ? saves.read(s) : undefined
        const values = read?.ok ? paths.map((path) => readPath(read.value, path)) : []
        // A slot the list leaves out may still hold a save, from a newer version: it is not empty, and is kept.
        const holds = saves.exportSlot(s) !== ''
        return { slot: s, empty: !found && !holds, unread: !found && holds, savedAt: found?.savedAt ?? 0, values }
      }),
    controls: computed(settings.store, (all) =>
      actions.map((action) => {
        const keys = all.bindings[0]?.keys[action.id] ?? []
        const key = keys[0]
        // A stick on the four arrows says "Arrows"; once a swap gives it another key, it says which key goes which way.
        const [left, right, up, down] = keys.map((one) => (one ? keyName(one) : '–'))
        const stickKeys = keys.join() === arrowKeys ? '' : parts.words.word('stickKeys', { left, right, up, down })
        const pad = all.bindings[0]?.pad[action.id]?.[0]
        const mouse = all.bindings[0]?.mouse?.[action.id]?.[0]
        return {
          id: action.id,
          label: action.label,
          kind: action.kind,
          key: action.kind === 'stick' ? stickKeys : key ? keyName(key) : '–',
          pad: pad ? padName(pad) : '–',
          padInput: pad ?? '',
          mouse: mouse ? mouseWord(mouse) : '',
          canTap: action.canTap === true,
        }
      }),
    ),
    usingPad: touch.usingPad,
    usingMouse: touch.usingMouse,
    capturing: parts.capture.capturing,
    capture: (action) => parts.capture.capturing.set(action),
    tapping: computed(settings.store, (all) => tappable && (all.bindings[0]?.tap.length ?? 0) > 0),
    setTapping: (on) => settings.set('bindings', setTap(settings.get('bindings') as Bindings[], actions, on)),
    touchControls: touch.controls,
    touchPick: touch.pick,
    moveTouch: touch.move,
    resizeTouch: touch.resize,
    resetTouch: touch.reset,
    touchInput: parts.touchInput,
    credits: parts.credits,
    access: parts.access,
    assetUrl: parts.assetUrl,
    parts: parts.parts,
    fullscreen: parts.fullscreen,
    sideways: parts.sideways,
    sharpScreen: parts.sharpScreen,
    canBuzz: parts.canBuzz,
  }
}
