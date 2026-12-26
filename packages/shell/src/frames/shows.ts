import type { Has } from '../devices/device.ts'
import type { Item, deviceWhens } from '../formats/screen-schemas.ts'
import { motionLevel } from '../settings/motion.ts'

/** Each `when` that follows a device; `has-buttons` (a drop-down's) is keys or a pad. */
const devices: Record<(typeof deviceWhens)[number] | 'has-buttons', (has: Has) => boolean> = {
  'has-pad': (has) => has.pad,
  'has-touch': (has) => has.touch,
  'has-keys': (has) => has.keys,
  'has-buttons': (has) => has.keys || has.pad,
}

/** Whether a part whose `when` follows a device shows now, or undefined for any other `when` (it has its own rule). */
export function deviceShows(when: string | undefined, has: Has): boolean | undefined {
  return devices[when as keyof typeof devices]?.(has)
}

/** What a screen's rows show by: the device, a save, a finished round kept, and what the page and the game can do. */
export type Now = {
  has: Has
  multiplayer?: boolean
  online?: boolean
  canPlus?: boolean
  difficulty?: boolean
  saved: boolean
  replay: boolean
  sharpScreen: boolean
  readableFont: boolean
  canBuzz: boolean
  fullscreen: boolean
  /** A ready-made layout the page can use, for the layout picker. */
  layouts: boolean
  /** An action that can be tapped instead of held, for "Tap instead of hold". */
  canTap: boolean
}

/** Lists that draw nothing at times, and when they draw something. */
const lists: Partial<Record<Extract<Item, { type: 'list' }>['from'], (now: Now) => boolean>> = {
  controls: (now) => devices['has-buttons'](now.has),
  layouts: (now) => now.layouts,
  difficulty: (now) => !!now.difficulty,
  tap: (now) => now.canTap,
}

/** Whether a row shows now. A drop-down shows while its own `when` holds and one of its rows shows. */
export function shows(item: Item, now: Now): boolean {
  const device = deviceShows(item.when, now.has)
  if (item.type === 'section' || item.type === 'panel')
    return device !== false && item.items.some((row) => shows(row, now))
  if (item.type === 'slider' && item.setting === 'rumbleStrength' && !now.has.canRumblePad) return false
  if (device !== undefined) return device
  if (item.type === 'steps') return item.when !== 'sharp-screen' || now.sharpScreen
  // The letters switch would do nothing without the font: where the game has none, it is not there.
  if (item.type === 'switch' && item.setting === 'readableFont' && !now.readableFont) return false
  if (item.type === 'switch') return item.when !== 'can-buzz' || now.canBuzz || !!now.has.canRumblePad
  if (item.type === 'list') return lists[item.from]?.(now) ?? true
  if (item.type !== 'button' || item.when === undefined) return true
  if (item.when === 'can-multiplayer') return !!now.multiplayer
  if (item.when === 'has-online') return !!now.online
  if (item.when === 'can-fullscreen') return now.fullscreen
  if (item.when === 'can-plus') return !!now.canPlus
  if (item.when === 'has-replay') return now.replay
  return (item.when === 'has-save') === now.saved
}

/** Rows keep their stored value even when another setting changes its effect. */
export function rowNote(
  item: { setting: string; id: string; help?: string },
  settings: { motion: number; buzz: boolean; contrast: number },
) {
  const id = 'note-' + item.id
  // Most uses white for muted text and for button faces. Keep the button ink there.
  const off = (word: string) => ({ id, word, dim: true, muted: settings.contrast !== 2 })
  if (item.setting === 'rumbleStrength' && !settings.buzz) return off('offByRumble')
  if (item.setting === 'shakeStrength' || item.setting === 'hitFlash') {
    if (settings.motion === motionLevel.off) return off('offByLessMotion')
    if (settings.motion === motionLevel.reduced) return { id, word: 'halvedByLessMotion', dim: false, muted: false }
  }
  if (item.help) return { id, word: item.help, dim: false, muted: false }
}

export const controlsList = (item: Item): boolean =>
  item.type === 'section' || item.type === 'panel'
    ? item.items.some(controlsList)
    : item.type === 'list' && ['controls', 'layouts'].includes(item.from)
