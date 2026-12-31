import type { QualityLevel, Action, Bindings, KeyValue } from '@automataframework/core'
import { type PersistentStore, persistentAtom, setPersistentEngine } from '@nanostores/persistent'
import { atom, computed, type ReadableAtom } from 'nanostores'
import { motionLevel } from './motion.ts'

/**
 * Where one on-screen control sits: its middle `across` px in from the `from` side of the safe box and `up` px up from
 * its bottom, and its size.
 */
export type TouchPlace = { from: 'left' | 'right'; across: number; up: number; size: number }

/** What a player can change. Each `setting` a screen file names is one of these keys. */
export type Settings = {
  language: string
  master: number
  music: number
  effects: number
  /** Background sound (wind, a crowd), on its own bus under the music. */
  background: number
  mute: boolean
  textSize: 0 | 1 | 2
  contrast: 0 | 1 | 2
  hudMode: 0 | 1
  /** Follow the game (0), keep north up (1) or keep the player facing up (2). */
  minimapHeading: 0 | 1 | 2
  motion: 0 | 1 | 2
  /** The colours: Normal (0), or for eyes that find red (1), green (2) or blue (3) hard to see. */
  palette: 0 | 1 | 2 | 3
  /** Letters made for dyslexia, where the game has the font. */
  readableFont: boolean
  bindings: Bindings[]
  touch: TouchPlace[]
  frameCounter: boolean
  /** Auto (0), Low, Medium, High or Ultra: how sharp the game is drawn. */
  graphics: 0 | QualityLevel
  /** The phone or active controller may vibrate when the game asks. */
  buzz: boolean
  shakeStrength: number
  saveGameOnly: boolean
  flags?: Record<string, boolean> | undefined
  hitFlash: boolean
  rumbleStrength: number
  /** The player has answered "Pick your language" (or played before it was asked). */
  languagePicked: boolean
  /** While "Keep it?" asks: the language the player came from, so a page closed mid-count starts in it; '' is none. */
  languageBefore: string
  /** The player has seen the flashing-lights warning. */
  flashSeen: boolean
  /** The player has been told this device has no graphics card the game can use: once is enough. */
  gpuNoted: boolean
  /** Read menus aloud: each screen's title and each part as it takes the focus. */
  difficulty: string
  playerOrder: number[]
  subtitles: boolean
  subtitleSize: 0 | 1 | 2
  subtitleBackground: 0 | 1 | 2
  narrateGame: boolean
  narrate: boolean
  /** Show sounds as words: a game's cues as a line of words on the screen. */
  soundMarks: boolean
  captions: boolean
  /** Sound cues: a short sound for a game's cues and for moving, pressing and going back on the screens. */
  soundCues: boolean
  /** The Accessibility presets that are on: a starting point, each setting can still be changed after. */
  presets: PresetName[]
  /** What each preset that is on replaced, and what it set, so turning it off puts back only what it changed. */
  presetKept: PresetKept
  /** The controls layout in use, by its id in the controls file: '' is the first. */
  layout: string
  /** How much the on-screen buttons show when they fade, from 30 to 100 (per cent). */
  touchOpacity: number
  /** How fast the game runs, from 50 to 100 in tens (per cent); nothing in the game changes but the time it takes. */
  gameSpeed: number
}
/** Per preset that is on: the values it replaced and the values it set, one for each part it changes. */
export type PresetKept = Partial<Record<PresetName, { before: unknown[]; set: unknown[] }>>
/** The Accessibility presets: help seeing, help hearing, help with buttons. */
const presetNames = ['seeing', 'hearing', 'buttons'] as const
export type PresetName = (typeof presetNames)[number]
export type SettingName = keyof Settings

/** What the device asks for on a first visit. The browser's own by default; a test hands in its own. */
export type Asks = { languages: readonly string[]; lessMotion: boolean; moreContrast: boolean; fontPx: number }

/** Bigger text's levels multiply the base size by these. */
const textScale = [1, 1.15, 1.3] as const
/** Less motion level 1 makes every move this much shorter. */
const shorter = 0.4
/** The on-screen controls' sizes, from the smallest. Level 1 is the size the controls file draws. */
export const touchSizes = [0.75, 1, 1.25, 1.5] as const

const levelOf = <Top extends number>(value: unknown, top: Top): value is Top =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= top

const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((one) => typeof one === 'string')
const record = (value: unknown): value is Record<string, string[]> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every(strings)
/** Early times are whole ticks, up to 30 (0.5 s at 60 a second). */
const earlyTicks = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((n) => levelOf(n, 30))
const isBindings = (value: unknown): value is Bindings => {
  const b = value as Bindings
  return (
    typeof value === 'object' &&
    value !== null &&
    record(b.keys) &&
    record(b.pad) &&
    strings(b.tap) &&
    (b.mouse === undefined || record(b.mouse)) &&
    (b.early === undefined || earlyTicks(b.early))
  )
}
const distance = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n) && n >= 0
// A place kept in the old form (shares of the stage) is not a place any more: it is dropped as any wrong setting is.
const isPlace = (value: unknown): value is TouchPlace => {
  const p = value as TouchPlace
  return (
    typeof value === 'object' &&
    value !== null &&
    (p.from === 'left' || p.from === 'right') &&
    distance(p.across) &&
    distance(p.up) &&
    touchSizes.includes(p.size as 1)
  )
}

export const qualityNames = ['low', 'medium', 'high', 'ultra'] as const satisfies readonly QualityLevel[]
const fits: { [Key in SettingName]-?: (value: unknown) => boolean } = {
  language: (v) => typeof v === 'string',
  master: (v) => typeof v === 'number' && v >= 0 && v <= 100,
  music: (v) => typeof v === 'number' && v >= 0 && v <= 100,
  effects: (v) => typeof v === 'number' && v >= 0 && v <= 100,
  background: (v) => typeof v === 'number' && v >= 0 && v <= 100,
  mute: (v) => typeof v === 'boolean',
  textSize: (v) => levelOf(v, 2),
  contrast: (v) => levelOf(v, 2),
  hudMode: (v) => levelOf(v, 1),
  minimapHeading: (v) => levelOf(v, 2),
  motion: (v) => levelOf(v, motionLevel.off),
  palette: (v) => levelOf(v, 3),
  readableFont: (v) => typeof v === 'boolean',
  bindings: (v) => Array.isArray(v) && v.every(isBindings),
  touch: (v) => Array.isArray(v) && v.every(isPlace),
  frameCounter: (v) => typeof v === 'boolean',
  graphics: (v) => v === 0 || qualityNames.some((level) => level === v),
  shakeStrength: (value) => levelOf(value, 200) && value % 10 === 0,
  saveGameOnly: (value) => typeof value === 'boolean',
  flags: (value) =>
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.values(value).every((item) => typeof item === 'boolean'),
  hitFlash: (value) => typeof value === 'boolean',
  rumbleStrength: (value) => levelOf(value, 100) && value % 10 === 0,
  buzz: (v) => typeof v === 'boolean',
  languagePicked: (v) => typeof v === 'boolean',
  languageBefore: (v) => typeof v === 'string',
  flashSeen: (v) => typeof v === 'boolean',
  gpuNoted: (v) => typeof v === 'boolean',
  difficulty: (v) => typeof v === 'string',
  playerOrder: (v) => Array.isArray(v) && v.toSorted().join() === '0,1,2,3' && v.every(Number.isInteger),
  subtitles: (v) => typeof v === 'boolean',
  narrateGame: (v) => typeof v === 'boolean',
  subtitleSize: (v) => levelOf(v, 2),
  subtitleBackground: (v) => levelOf(v, 2),
  narrate: (v) => typeof v === 'boolean',
  soundMarks: (v) => typeof v === 'boolean',
  captions: (v) => typeof v === 'boolean',
  soundCues: (v) => typeof v === 'boolean',
  presets: (v) => strings(v) && v.every((name) => presetNames.includes(name as PresetName)),
  presetKept: (v) =>
    typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    Object.entries(v).every(
      ([name, one]) =>
        presetNames.includes(name as PresetName) &&
        Array.isArray((one as { before?: unknown })?.before) &&
        Array.isArray((one as { set?: unknown })?.set),
    ),
  layout: (v) => typeof v === 'string',
  touchOpacity: (v) => typeof v === 'number' && Number.isInteger(v) && v >= 30 && v <= 100,
  gameSpeed: (v) => typeof v === 'number' && v % 10 === 0 && v >= 50 && v <= 100,
}

/** True when a value can stand for this setting, as a kept one is checked when it is read back. */
export const fitsSetting = (name: SettingName, value: unknown): boolean => fits[name](value)

const matches = (query: string): boolean => globalThis.matchMedia?.(query).matches === true

/** The browser's own answers: language, `prefers-reduced-motion`, `prefers-contrast` and the page's font size. */
export function browserAsks(): Asks {
  return {
    languages: globalThis.navigator?.languages ?? [],
    lessMotion: matches('(prefers-reduced-motion: reduce)'),
    moreContrast: matches('(prefers-contrast: more)'),
    fontPx: Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
  }
}

/**
 * The player's settings, kept in the browser under `automata:<game id>:settings`. A first visit follows the device: the
 * language it asks for (when the game has it), Less motion at level 2 when it asks for less motion, More contrast at
 * level 1 when it asks for more, and Bigger text at level 1 over 16 px and level 2 over 20 px. `bindings` start as the
 * controls file's own, one per player.
 */
export function createSettings(
  store: KeyValue,
  gameId: string,
  languages: string[],
  asks: Asks,
  bindings: Bindings[] = [],
  layouts: (layout: string) => Bindings[] | undefined = () => undefined,
  actions: Action[] = [],
) {
  const key = `automata:${gameId}:settings`
  const first = languages[0] ?? 'en'
  const asked = asks.languages.map((l) => l.toLowerCase().split('-')[0]).find((l) => l && languages.includes(l))
  let base: Settings = {
    language: asked ?? first,
    master: 80,
    music: 60,
    effects: 80,
    background: 70,
    mute: false,
    textSize: asks.fontPx > 20 ? 2 : asks.fontPx > 16 ? 1 : 0,
    contrast: asks.moreContrast ? 1 : 0,
    hudMode: 0,
    minimapHeading: 0,
    motion: asks.lessMotion ? motionLevel.off : motionLevel.normal,
    palette: 0,
    readableFont: false,
    bindings: structuredClone(bindings),
    touch: [],
    frameCounter: false,
    graphics: 0,
    buzz: true,
    shakeStrength: 100,
    saveGameOnly: false,
    flags: undefined,
    hitFlash: true,
    rumbleStrength: 100,
    languagePicked: false,
    languageBefore: '',
    flashSeen: false,
    gpuNoted: false,
    narrate: false,
    narrateGame: false,
    difficulty: '',
    playerOrder: [0, 1, 2, 3],
    subtitles: true,
    subtitleSize: 1,
    subtitleBackground: 1,
    soundMarks: false,
    captions: false,
    soundCues: false,
    presets: [],
    presetKept: {},
    layout: '',
    touchOpacity: 100,
    gameSpeed: 100,
  }
  /** Stored text back to settings: every value is checked, and anything that does not fit is the base's own. */
  const decode = (raw: string): Settings => {
    const current: Settings = { ...base }
    try {
      const saved = JSON.parse(raw) as Record<string, unknown>
      // A player with settings from before the language question already has their language.
      current.languagePicked = true
      if (saved.narrateGame === undefined) saved.narrateGame = saved.narrate
      if (saved.graphics === 1 || saved.graphics === 2 || saved.graphics === 3)
        saved.graphics = qualityNames[saved.graphics - 1]
      // Bigger text had a fourth step, cut because it broke the layout; a player who chose it gets the biggest left.
      if (saved.textSize === 3) saved.textSize = 2
      for (const name of Object.keys(base) as SettingName[]) {
        if (fits[name](saved[name])) (current as Record<string, unknown>)[name] = saved[name]
      }
      if (!languages.includes(current.language)) current.language = base.language
      if (!languages.includes(current.languageBefore)) current.languageBefore = ''
      // Bindings from another version of the controls file are only kept when there is one for each player.
      if (current.bindings.length !== base.bindings.length) current.bindings = base.bindings
      for (const { id, axis } of actions) {
        if (!axis) continue
        for (const { keys } of current.bindings) {
          const kept = keys[id]
          if (kept?.length === 4) keys[id] = axis === 'horizontal' ? kept.slice(0, 2) : kept.slice(2)
        }
      }
      // Bindings kept from before the mouse take the controls file's mouse inputs.
      current.bindings = current.bindings.map((own, player) =>
        own.mouse === undefined ? { ...own, mouse: base.bindings[player]?.mouse ?? {} } : own,
      )
      return current
    } catch {
      return { ...base }
    }
  }
  // The store is Nano Stores' persistent atom, over this game's key-value store: the same key and the same JSON as
  // before, so settings a player made earlier read back. Other tabs are not followed, as before.
  setPersistentEngine(engineOver(store), quiet)
  // An undefined encoding clears only the proxy key, so publishing defaults leaves host storage untouched.
  let untouched: Settings | undefined
  const current = persistentAtom<Settings>(key, base, {
    encode: (value) => (value === untouched ? undefined : JSON.stringify(value)),
    decode,
    listen: false,
  })
  const preview = (import.meta as { env?: { DEV?: boolean } }).env?.DEV ? atom<Partial<Settings>>({}) : undefined
  const visible = preview ? computed([current, preview], (stored, overlay) => ({ ...stored, ...overlay })) : current
  return {
    ...(preview && { preview }),
    /** The settings as a store (Observer): Svelte reads it with `$`, and anything else with `subscribe`. */
    store: visible as ReadableAtom<Settings>,
    /** Controls are content. Their defaults arrive after the settings needed to build the engine. */
    configureControls(defaults: Bindings[], layout: typeof layouts, names: Action[]) {
      base = { ...base, bindings: structuredClone(defaults) }
      layouts = layout
      actions = names
      const raw = store.get(key)
      const next = { ...current.get(), bindings: raw === null ? structuredClone(defaults) : decode(raw).bindings }
      untouched = raw === null ? next : undefined
      current.set(next)
    },
    all: (): Settings => visible.get(),
    get: <Key extends SettingName>(name: Key): Settings[Key] => visible.get()[name],
    set<Key extends SettingName>(name: Key, value: Settings[Key]): void {
      current.set({ ...current.get(), [name]: value })
    },
    /** The settings a first visit starts with: what a preset puts back when it is turned off. */
    starting: (): Settings => structuredClone(base),
    /** How the controls came: the layout in use, or the controls file's own when it names none the file has. */
    defaultBindings: (): Bindings[] => structuredClone(layouts(current.get().layout) ?? base.bindings),
    subscribe: (listener: (settings: Settings) => void): (() => void) => visible.subscribe(listener),
  }
}

// No other tab is listened to.
const quiet = { addEventListener: (): void => {}, removeEventListener: (): void => {} }

/** A game's key-value store as the storage Nano Stores writes to. A store that will not keep a value (private mode, a
 * full disk) leaves the choice standing for this visit, as before. */
function engineOver(store: KeyValue): PersistentStore {
  const read = (name: string | symbol): string | undefined => {
    if (typeof name !== 'string') return undefined
    try {
      return store.get(name) ?? undefined
    } catch {
      return undefined
    }
  }
  return new Proxy({} as PersistentStore, {
    get: (_, name) => read(name),
    has: (_, name) => read(name) !== undefined,
    set(_, name, value: string) {
      try {
        store.set(String(name), value)
      } catch {
        // The choice still holds for this visit.
      }
      return true
    },
  })
}

/** The classes and numbers the levels put on the shell root. Every part reads these; none has a branch of its own. */
export function levelStyle(settings: Pick<Settings, 'textSize' | 'contrast' | 'motion'> & { readableFont?: boolean }): {
  classes: string
  vars: string
} {
  const classes = [`text-${settings.textSize}`, `contrast-${settings.contrast}`, `motion-${settings.motion}`]
  if (settings.contrast === 2) classes.push('plain')
  if (settings.readableFont === true) classes.push('readable')
  const mo = settings.motion === motionLevel.normal ? 1 : settings.motion === motionLevel.reduced ? shorter : 0
  return { classes: classes.join(' '), vars: `--ts:${textScale[settings.textSize]};--mo:${mo}` }
}
