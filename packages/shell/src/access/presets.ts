import type { Action } from '@automataframework/core'
import { setTap } from '../remap/remap.ts'
import {
  type PresetKept,
  type PresetName,
  type Settings,
  type TouchPlace,
  fitsSetting,
  touchSizes,
} from '../settings/settings.ts'
import { arcLevel, firstPlaces, grown, sizeLevel, touchActions } from '../touch-layout/places.ts'

/**
 * What a preset needs to know: the settings now, the ones a first visit starts with, the actions, the controls, and
 * whether the page has the readable font.
 */
type Now = { now: Settings; start: Settings; actions: Action[]; places: TouchPlace[]; readable: boolean }

/** One thing a preset changes: how to read it from the settings, what the preset sets it to, and how to put it back. */
type Part = {
  read(settings: Settings): unknown
  on(n: Now): unknown
  put(settings: Settings, value: unknown): Partial<Settings>
}

/**
 * The biggest layout: an arc as drawn becomes the arc drawn at the biggest size (each box shape draws its own); a
 * layout a player made grows as one until its biggest control is the biggest size.
 */
function biggest(places: TouchPlace[], actions: Action[]): TouchPlace[] {
  const onTouch = touchActions(actions)
  if (arcLevel(onTouch, places) !== undefined) return firstPlaces(onTouch, 'sideways', 2)
  return grown(places, touchSizes.length - 1 - Math.max(0, ...places.map((place) => sizeLevel(place))))
}
const max = (a: number, b: number): number => (a > b ? a : b)

/** A setting a preset sets on its own. */
const plain = <Key extends keyof Settings>(name: Key, on: (n: Now) => Settings[Key]): Part => ({
  read: (settings) => settings[name],
  on,
  put: (_, value) => (fitsSetting(name, value) ? { [name]: value } : {}),
})

/** Tap instead of hold, read and put back per player, so keys remapped after the preset are left as they are. */
const tap: Part = {
  read: (settings) => settings.bindings.map((own) => own.tap),
  on: ({ now, actions }) => setTap(now.bindings, actions, true).map((own) => own.tap),
  put: (settings, value) => {
    const taps = Array.isArray(value) ? (value as unknown[]) : []
    const bindings = settings.bindings.map((own, player) => ({ ...own, tap: (taps[player] as string[]) ?? [] }))
    return fitsSetting('bindings', bindings) ? { bindings } : {}
  },
}

/**
 * Each preset as the parts it changes (a table of Strategies). Turned on, a preset never makes a bigger choice smaller.
 */
const presets: Record<PresetName, Part[]> = {
  seeing: [
    plain('textSize', ({ now }) => max(now.textSize, 2) as Settings['textSize']),
    plain('contrast', ({ now }) => max(now.contrast, 1) as Settings['contrast']),
    plain('narrateGame', () => true),
    plain('narrate', () => true),
    plain('soundCues', () => true),
    // Only where the game has the font: a switch the player cannot see is never turned on.
    plain('readableFont', ({ now, readable }) => readable || now.readableFont),
  ],
  hearing: [plain('subtitles', () => true), plain('soundMarks', () => true), plain('captions', () => true)],
  buttons: [tap, plain('touch', ({ places, actions }) => biggest(places, actions))],
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * The settings a preset changes when it is turned on or off, with the list of presets that are on and what each one
 * replaced. A preset is a starting point: any setting can be changed after it, and the preset stays on. Turned off, it
 * puts back what it replaced, but only where the setting is still as the preset left it: a choice made after it stays.
 */
export function presetChanges(name: PresetName, on: boolean, n: Now): Partial<Settings> {
  const parts = presets[name]
  const others = n.now.presets.filter((one) => one !== name)
  const kept: PresetKept = { ...n.now.presetKept }
  const changes: Partial<Settings> = {}
  if (on) {
    const set = parts.map((part) => part.on(n))
    kept[name] = { before: parts.map((part) => part.read(n.now)), set }
    for (const [i, part] of parts.entries()) Object.assign(changes, part.put({ ...n.now, ...changes }, set[i]))
  } else {
    // Turned off with nothing kept (settings from before this was kept): back to how a first visit has it.
    const was = kept[name] ?? { before: parts.map((part) => part.read(n.start)), set: parts.map((part) => part.on(n)) }
    delete kept[name]
    for (const [i, part] of parts.entries()) {
      const settings = { ...n.now, ...changes }
      if (same(part.read(settings), was.set[i])) Object.assign(changes, part.put(settings, was.before[i]))
    }
  }
  return { ...changes, presets: on ? [...others, name] : others, presetKept: kept }
}
