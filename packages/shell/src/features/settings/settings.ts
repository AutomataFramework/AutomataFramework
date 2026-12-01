import type { Bindings, KeyValue } from '@automataframework/core'

/** Where one on-screen control sits: its middle as a share of the stage (0 to 1 across, 0 to 1 down), and its size. */
export type TouchPlace = { x: number; y: number; size: number }

/** What a player can change. Each `setting` a screen file names is one of these keys. */
export type Settings = {
  language: string
  master: number
  music: number
  effects: number
  mute: boolean
  textSize: 0 | 1 | 2 | 3
  contrast: 0 | 1 | 2
  motion: 0 | 1 | 2
  bindings: Bindings[]
  touch: TouchPlace[]
  frameCounter: boolean
}
export type SettingName = keyof Settings

/** What the device asks for on a first visit. The browser's own by default; a test hands in its own. */
export type Asks = { languages: readonly string[]; lessMotion: boolean; moreContrast: boolean; fontPx: number }

/** Bigger text's levels multiply the base size by these. */
const textScale = [1, 1.15, 1.3, 1.5] as const
/** Less motion level 1 makes every move this much shorter. */
const shorter = 0.4
/** The on-screen controls' sizes, from the smallest. Level 1 is the size the controls file draws. */
export const touchSizes = [0.75, 1, 1.25, 1.5] as const

const levelOf = <N extends number>(value: unknown, top: N): value is N =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= top

const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((one) => typeof one === 'string')
const record = (value: unknown): value is Record<string, string[]> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every(strings)
const isBindings = (value: unknown): value is Bindings => {
  const b = value as Bindings
  return typeof value === 'object' && value !== null && record(b.keys) && record(b.pad) && strings(b.tap)
}
const share = (n: unknown): boolean => typeof n === 'number' && n >= 0 && n <= 1
const isPlace = (value: unknown): value is TouchPlace => {
  const p = value as TouchPlace
  return typeof value === 'object' && value !== null && share(p.x) && share(p.y) && touchSizes.includes(p.size as 1)
}

/** True when a stored value can stand for this setting: anything else is thrown away, never trusted. */
const fits: { [K in SettingName]: (value: unknown) => boolean } = {
  language: (v) => typeof v === 'string',
  master: (v) => typeof v === 'number' && v >= 0 && v <= 100,
  music: (v) => typeof v === 'number' && v >= 0 && v <= 100,
  effects: (v) => typeof v === 'number' && v >= 0 && v <= 100,
  mute: (v) => typeof v === 'boolean',
  textSize: (v) => levelOf(v, 3),
  contrast: (v) => levelOf(v, 2),
  motion: (v) => levelOf(v, 2),
  bindings: (v) => Array.isArray(v) && v.every(isBindings),
  touch: (v) => Array.isArray(v) && v.every(isPlace),
  frameCounter: (v) => typeof v === 'boolean',
}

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
) {
  const key = `automata:${gameId}:settings`
  const first = languages[0] ?? 'en'
  const asked = asks.languages.map((l) => l.toLowerCase().split('-')[0]).find((l) => l && languages.includes(l))
  const base: Settings = {
    language: asked ?? first,
    master: 80,
    music: 60,
    effects: 80,
    mute: false,
    textSize: asks.fontPx > 20 ? 2 : asks.fontPx > 16 ? 1 : 0,
    contrast: asks.moreContrast ? 1 : 0,
    motion: asks.lessMotion ? 2 : 0,
    bindings: structuredClone(bindings),
    touch: [],
    frameCounter: false,
  }
  let current: Settings = { ...base }
  try {
    const raw = store.get(key)
    const saved = raw === null ? {} : (JSON.parse(raw) as Record<string, unknown>)
    for (const name of Object.keys(base) as SettingName[]) {
      if (fits[name](saved[name])) (current as Record<string, unknown>)[name] = saved[name]
    }
    if (!languages.includes(current.language)) current.language = base.language
    // Bindings from another version of the controls file are only kept when there is one for each player.
    if (current.bindings.length !== base.bindings.length) current.bindings = base.bindings
  } catch {
    current = { ...base }
  }
  const listeners = new Set<(settings: Settings) => void>()
  return {
    all: (): Settings => current,
    get: <K extends SettingName>(name: K): Settings[K] => current[name],
    set<K extends SettingName>(name: K, value: Settings[K]): void {
      current = { ...current, [name]: value }
      try {
        store.set(key, JSON.stringify(current))
      } catch {
        // The browser would not keep it (private mode, storage full): the choice still holds for this visit.
      }
      for (const listener of listeners) listener(current)
    },
    /** The controls file's own bindings again. */
    defaultBindings: (): Bindings[] => structuredClone(base.bindings),
    subscribe(listener: (settings: Settings) => void): () => void {
      listeners.add(listener)
      listener(current)
      return () => void listeners.delete(listener)
    },
  }
}

/** The classes and numbers the levels put on the shell root. Every part reads these; none has a branch of its own. */
export function levelStyle(settings: Pick<Settings, 'textSize' | 'contrast' | 'motion'>): {
  classes: string
  vars: string
} {
  const classes = [`text-${settings.textSize}`, `contrast-${settings.contrast}`, `motion-${settings.motion}`]
  if (settings.textSize === 3 || settings.contrast === 2) classes.push('plain')
  const mo = settings.motion === 0 ? 1 : settings.motion === 1 ? shorter : 0
  return { classes: classes.join(' '), vars: `--ts:${textScale[settings.textSize]};--mo:${mo}` }
}
