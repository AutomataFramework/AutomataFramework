import {
  type QualityLevel,
  type Action,
  type Bindings,
  type Layout,
  type createSaves,
  createSimulationHost,
} from '@automataframework/core'
import { type ReadableAtom, atom, computed, map } from 'nanostores'
import type { Events } from '../events/bus.ts'
import type { Credits } from '../formats/screen-schemas.ts'
import type { Film, Host, SaveRow } from '../host/host.ts'
import { layoutName, layoutRow } from '../controls/layouts.ts'
import type { Parts } from '../parts/parts.ts'
import type { Session } from '../play/session.ts'
import type { Viewer } from '../replay/viewer.ts'
import { readPath } from '../hud/read-path.ts'
import type { Access } from '../access/access.ts'
import { type Report, keyName, mouseWord, padName, allTap, setTapFor, setTap, stickWayWord } from '../remap/remap.ts'
import type { Look } from '../theme/default.ts'
import type { Languages } from '../words/languages.ts'
import type { createTouchState } from '../touch-controls/state.ts'
import { stickLabel } from '../remap/stick-label.ts'

type SettingsApi = Pick<ReturnType<typeof import('../settings/settings.ts').createSettings>, 'get' | 'set' | 'store'>

/** The Facade the screens see: one object over the settings, the saves, the remapping and the on-screen controls. */
export function makeHost(parts: {
  online?: Host['online']
  local?: Host['local']
  settings: SettingsApi
  words: { word(name: string, inputs?: Record<string, unknown>, locale?: string): string }
  /** The language change that asks "Keep it?", and a count that goes up as a language's pack arrives. */
  keeper: Pick<Languages, 'change' | 'arrived'>
  events: Events
  look: Look
  lookAt(palette: number, order?: number[]): Look
  readableFont: boolean
  languages: string[]
  actions: Action[]
  saves: ReturnType<typeof createSaves>
  device: Host['device']
  ui: Host['ui']
  game: Host['game']
  drawnTick: Host['drawnTick']
  session: Pick<
    Session,
    'round' | 'state' | 'changedBars' | 'hasSave' | 'savesChanged' | 'playSaved' | 'cannotKeep' | 'hasReplay' | 'remove'
  >
  /** The replay's viewer: the bar reads it and calls its commands. */
  viewer: Viewer
  /** True while the saving sign shows. */
  saving: ReadableAtom<boolean>
  navigator: {
    hud: Host['hud']
    counting: Host['counting']
    notice: ReadableAtom<string>
    saveInto(slot: string): boolean
    canSkip: ReadableAtom<boolean>
    noteKeyboard(on?: boolean): void
    settleFocus(): void
  }
  capture: {
    reset(action?: string): void
    capturing: ReadableAtom<string | null>
    place: ReadableAtom<number>
    status: ReturnType<typeof atom<Report | null>>
    wait(action: string | null, at?: number): void
  }
  touch: ReturnType<typeof createTouchState>
  has: Host['has']
  /** The controls file's layouts, and the bindings of each by its id. */
  layouts: Layout[]
  layoutBindings(id: string): Bindings[]
  touchInput(action: string, value: boolean | [number, number]): void
  hints: Host['hints']
  attributions?: Host['attributions']
  credits(): Credits | undefined
  access: Access
  assetUrl(id: string): string | undefined
  parts: Parts
  fullscreen: Host['fullscreen']
  turn: Host['turn']
  sideways: Host['sideways']
  lowered?: import('@automataframework/core').LookPort['lowered']
  qualities?: readonly QualityLevel[] | undefined
  sharpScreen: boolean
  actionRow: Host['actionRow']
  placedHud: Host['placedHud']
  picture(): HTMLElement
  canBuzz: boolean
  /** The controls file's `touchStick`: a stick that stays put (`fixed`) or comes to the thumb. */
  touchStick?: Host['touchStick'] | undefined
  /** Saves the replay, through where files go. */
  film: Film
  saveFiles: Host['saveFiles']
  destination: string
}): Host {
  const { settings, actions, saves, touch, local, hints, session, navigator, capture } = parts
  // A new function whenever the language changes, so every word on the screens is asked for again.
  const language = computed(settings.store, (all) => all.language)
  const arrived = parts.keeper.arrived
  const t = computed([language, arrived], () => (name: string, inputs?: Record<string, unknown>) => word(name, inputs))
  const width = atom(0)
  const word = (name: string, inputs?: Record<string, unknown>): string => parts.words.word(name, inputs)
  const labelOf = (id: string | undefined): string => word(actions.find((one) => one.id === id)?.label ?? id ?? '')
  const inputWord = (input: string): string => {
    if (input === 'stick:left') return word('padLeftStick')
    if (input === 'stick:right') return word('padRightStick')
    const way = stickWayWord(input)
    if (way) return word(way)
    if (/^(click|scroll)/.test(input)) return word(mouseWord(input))
    // A pad input has a kind before a colon (`button:0`); a key's code has none.
    return input.includes(':') ? padName(input) : keyName(input)
  }
  const status = capture.status
  const selected = local?.selected ?? atom(0)
  return {
    t,
    device: parts.device,
    hud: navigator.hud,
    facing: () => parts.parts.facing.get(),
    readPath: (path) => readPath(session.state(), path),
    round: session.round,
    ui: parts.ui,
    game: parts.game,
    hudShares: atom<number[]>([]),
    drawnTick: parts.drawnTick,
    counting: navigator.counting,
    signBox: atom<HTMLElement | null>(null),
    online: parts.online,
    local,
    settings: settings.store,
    set: (name, value) => settings.set(name, value),
    changeLanguage: (code) => parts.keeper.change(code, parts.parts, parts.words.word),
    send: (event) => parts.events.emit('send', event),
    changedBars: session.changedBars,
    hasSave: session.hasSave,
    languages: parts.languages,
    look: parts.look,
    lookAt: parts.lookAt,
    readableFont: parts.readableFont,
    stageWidth: width,
    setStageWidth: (w) => width.set(w),
    noteKeyboard: (on) => navigator.noteKeyboard(on),
    settleFocus: () => navigator.settleFocus(),
    notice: navigator.notice,
    canSkip: navigator.canSkip,
    savesChanged: session.savesChanged,
    saves: (paths) => {
      // The cards show saves while the game is paused, so they read into a world of their own.
      const cards = createSimulationHost('save cards')
      try {
        return (['auto', '1', '2', '3'] as const).map((s) => {
          // A damaged save with an earlier one is played as that save: the row has its time and play time, no picture.
          const found = saves.playable().find((row) => row.slot === s)
          const state = saves.stateOf(s)
          const read = state === 'reads' ? saves.read(s, cards) : undefined
          const values = read?.ok ? paths.map((path) => readPath(read.value, path)) : []
          const row: SaveRow = { slot: s, empty: state === 'empty', savedAt: found?.savedAt ?? 0, values }
          // A save from a newer version is kept for an update and never written over (`unread`); any other is damaged.
          if (state === 'newer') row.unread = true
          if (state === 'damaged') row.damaged = true
          if (found?.earlier) row.earlier = true
          if (found?.plus) row.plus = found.plus
          if (found) row.played = found.played
          if (found?.picture) row.picture = found.picture
          return row
        })
      } finally {
        cards.destroy()
      }
    },
    saving: parts.saving,
    cannotKeep: session.cannotKeep,
    playSaved: session.playSaved,
    saveInto: (slot) => navigator.saveInto(slot),
    load: (slot) => parts.events.emit('send', `slot-${slot}`),
    deleteSave: (slot) => session.remove(slot),
    controls: computed([settings.store, selected, local?.playing ?? atom([])], (all, player, seats) =>
      actions.map((action) => {
        const keys = all.bindings[local?.keySet() ?? 0]?.keys[action.id] ?? []
        const key = keys[0]
        const pad = all.bindings[player]?.pad[action.id]?.[0]
        const mouse = (!seats.length || seats[player]?.mouse) && all.bindings[0]?.mouse?.[action.id]?.[0]
        return {
          id: action.id,
          label: action.label,
          kind: action.kind,
          axis: action.axis,
          key: action.kind === 'stick' ? stickLabel(action, keys, parts.words.word) : key ? keyName(key) : '–',
          keys: action.kind === 'stick' ? [] : keys.map(keyName),
          pad: pad ? inputWord(pad) : '–',
          padInput: pad ?? '',
          mouse: mouse ? mouseWord(mouse) : '',
          canTap: action.canTap === true,
        }
      }),
    ),
    has: parts.has,
    usingPad: touch.usingPad,
    usingMouse: touch.usingMouse,
    capturing: capture.capturing,
    capturePlace: capture.place,
    capture: (action, at = 0) => capture.wait(action, at),
    conflict: computed(status, (report) => report?.player),
    controlStatus: computed([status, language], (report) =>
      report
        ? word(report.word, {
            player: word('player', { number: (report.player ?? 0) + 1 }),
            action: labelOf(report.action),
            other: labelOf(report.other),
            input: report.input ? inputWord(report.input) : '',
            layout: report.layout ? word(report.layout) : '',
          })
        : '',
    ),
    reportControls: (report) => status.set(report),
    layouts: parts.layouts.map((layout, at) => layoutRow(layout, at, actions, parts.layoutBindings(layout.id)[0])),
    layoutInUse: computed(settings.store, (all) => all.layout || (parts.layouts[0]?.id ?? '')),
    useLayout(id) {
      const at = parts.layouts.findIndex((layout) => layout.id === id)
      settings.set('layout', id)
      settings.set('bindings', parts.layoutBindings(id))
      status.set({ word: 'nowUsing', layout: layoutName(parts.layouts[at], at) })
    },
    resetAction: capture.reset,
    tapping: computed(settings.store, (all) => allTap(all.bindings, actions)),
    setTap: (action, on, player) =>
      settings.set('bindings', setTapFor(settings.store.get().bindings, action, on, player)),
    setTapping: (on) => settings.set('bindings', setTap(settings.get('bindings') as Bindings[], actions, on)),
    touchControls: touch.controls,
    touchShown: touch.shown,
    touchDrawn: touch.drawn,
    touchFaces: map<Record<string, string>>({}),
    touchStick: parts.touchStick ?? 'floating',
    touchPick: touch.pick,
    moveTouch: touch.move,
    nudgeTouch: touch.nudge,
    resizeTouch: touch.resize,
    resetTouch: touch.reset,
    touchEdit: touch.edit,
    touchInput: parts.touchInput,
    hints,
    attributions: parts.attributions,
    credits: parts.credits,
    access: parts.access,
    assetUrl: parts.assetUrl,
    parts: parts.parts,
    fullscreen: parts.fullscreen,
    turn: parts.turn,
    sideways: parts.sideways,
    lowered: parts.lowered,
    qualities: parts.qualities,
    sharpScreen: parts.sharpScreen,
    events: parts.events,
    picture: parts.picture,
    actionRow: parts.actionRow,
    placedHud: parts.placedHud,
    canBuzz: parts.canBuzz,
    replay: parts.viewer,
    hasReplay: session.hasReplay,
    focusKind: atom('other'),
    saveFiles: parts.saveFiles,
    destination: parts.destination,
    film: parts.film,
  }
}
