import type { Action } from '@automataframework/core'
import { setTap } from '../remap/remap.ts'
import { type PresetName, type Settings, type TouchPlace, touchSizes } from '../settings/settings.ts'

/** What a preset needs to know: the settings now, the ones a first visit starts with, the actions and the controls. */
type Now = { now: Settings; start: Settings; actions: Action[]; places: TouchPlace[] }

const biggest = touchSizes.at(-1) ?? 1.5
const sized = (places: TouchPlace[], size: number): TouchPlace[] => places.map((place) => ({ ...place, size }))
const max = <N extends number>(a: N, b: N): N => (a > b ? a : b)

/**
 * Each preset as what it turns on and what it puts back (a table of Strategies). Turned on, a preset never makes a
 * bigger choice smaller; turned off, it puts back only the settings it changes, to how a first visit has them.
 */
const presets: Record<PresetName, { on(n: Now): Partial<Settings>; off(n: Now): Partial<Settings> }> = {
  seeing: {
    on: ({ now }) => ({
      textSize: max(now.textSize, 2),
      contrast: max(now.contrast, 1),
      narrate: true,
      soundCues: true,
    }),
    off: ({ start }) => ({
      textSize: start.textSize,
      contrast: start.contrast,
      narrate: start.narrate,
      soundCues: start.soundCues,
    }),
  },
  hearing: {
    on: () => ({ captions: true }),
    off: ({ start }) => ({ captions: start.captions }),
  },
  buttons: {
    on: ({ now, actions, places }) => ({
      bindings: setTap(now.bindings, actions, true),
      touch: sized(places, biggest),
    }),
    off: ({ now, actions, places }) => ({ bindings: setTap(now.bindings, actions, false), touch: sized(places, 1) }),
  },
}

/**
 * The settings a preset changes when it is turned on or off, with the list of presets that are on. A preset is a
 * starting point: any setting can be changed after it, and the preset stays on.
 */
export function presetChanges(name: PresetName, on: boolean, now: Now): Partial<Settings> {
  const others = now.now.presets.filter((one) => one !== name)
  return { ...presets[name][on ? 'on' : 'off'](now), presets: on ? [...others, name] : others }
}
