import type { Device } from '../device/device.ts'
import type { ControlRow, View } from '../host/host.ts'
import { padPicture } from './pad-pictures.ts'

/** The banner's slides, touch first, then the pad, then keys and mouse together (owner, D2: three slides). */
export type Slide = 'touch' | 'pad' | 'desk'
export const slides: Slide[] = ['touch', 'pad', 'desk']
export const slideOf = (device: Device): Slide => (device === 'keys' || device === 'mouse' ? 'desk' : device)

/** Where the player is, as far as the controls go. */
export type Place =
  | { kind: 'play' }
  | { kind: 'menu'; back: boolean; changes: boolean }
  | { kind: 'splash'; skippable: boolean }
  | { kind: 'remap' }

/** One way to give a hint's action: a pad picture, the text on a key cap, or a message name. */
export type HintInput = { picture: string } | { cap: string } | { word: string }
/** `label` is a message name; an empty `inputs` is a hint that is only its words. */
export type Hint = { label: string; inputs: HintInput[] }

/** The place the player is now, read from what the shell shows. */
export function placeOf(now: {
  view: View
  capturing: string | null
  dialog: boolean
  startsInPlay: boolean
  /** True when the flow gives the place now a `back` (`flow.handles('back')`), as the pause screen has. */
  flowBack: boolean
  /** False while a splash holds its skip. */
  canSkip: boolean
}): Place {
  const { view } = now
  if (now.capturing !== null) return { kind: 'remap' }
  if (now.dialog || view.kind === 'ask') return { kind: 'menu', back: true, changes: false }
  if (view.kind === 'play') return { kind: 'play' }
  // Before the first screen (under "Click to try"), what the first screen will be.
  if (view.kind === 'none') return now.startsInPlay ? { kind: 'play' } : { kind: 'menu', back: false, changes: false }
  if (view.screen.layout === 'splash') return { kind: 'splash', skippable: now.canSkip }
  // On a screen the arrows and the d-pad change a value only on a slider; steps are buttons, reached with Move.
  const changes = view.screen.items.some((item) => item.type === 'slider')
  return { kind: 'menu', back: view.screen.back === true || now.flowBack, changes }
}

/** A row's key as the Controls screen and the strip both show it; a stick on the four arrows is the word `arrows`. */
export const keyInput = (row: ControlRow): HintInput =>
  row.kind === 'stick' && row.key === '' ? { word: 'arrows' } : { cap: row.key }

/** A row's pad input as a picture; with none, the row's own words ("Pad 9", "Left stick up"), "–" when it has none. */
const padInput = (row: ControlRow): HintInput =>
  padPicture(row.padInput) ? { picture: row.padInput } : { cap: row.padInput === '' || row.pad === '' ? '–' : row.pad }

const caps = (...texts: string[]): HintInput[] => texts.map((cap) => ({ cap }))
const drawn = (...inputs: string[]): HintInput[] => inputs.map((picture) => ({ picture }))

/** The hints for one slide at one place (Strategy: one list per slide and place, chosen by data). */
export function hintsFor(slide: Slide, place: Place, rows: readonly ControlRow[]): Hint[] {
  const pad = slide === 'pad'
  if (place.kind === 'splash') {
    if (!place.skippable) return []
    const any = { touch: 'tapAnywhere', pad: 'anyButton', desk: 'anyKey' }[slide]
    return [{ label: 'hintSkip', inputs: [{ word: any }] }]
  }
  if (place.kind === 'remap') {
    const keep = { touch: [{ word: 'tapItAgain' }], pad: drawn('button:1'), desk: caps('Esc') }[slide]
    return [{ label: 'hintKeepKey', inputs: keep }]
  }
  if (place.kind === 'play') {
    if (slide === 'touch') return [{ label: 'hintScreenButtons', inputs: [] }]
    const each = rows.map((row) => {
      if (pad) return { label: row.label, inputs: [padInput(row)] }
      const mouse: HintInput[] = row.mouse ? [{ word: 'hintOr' }, { word: row.mouse }] : []
      return { label: row.label, inputs: [keyInput(row), ...mouse] }
    })
    return [...each, { label: 'hintPause', inputs: pad ? drawn('button:9') : caps('Esc') }]
  }
  if (slide === 'touch') return [{ label: 'hintTapAButton', inputs: [] }]
  return [
    { label: 'hintMove', inputs: pad ? drawn('dpad') : caps('↑', '↓') },
    { label: 'hintChoose', inputs: pad ? drawn('button:0') : caps('Enter') },
    ...(place.back ? [{ label: 'hintBack', inputs: pad ? drawn('button:1') : caps('Esc') }] : []),
    ...(place.changes ? [{ label: 'hintChange', inputs: pad ? drawn('button:14', 'button:15') : caps('←', '→') }] : []),
  ]
}

/** The strip's height where the game's page part is at least this wide. */
const wideFrom = 720
/** The least height the game's box keeps; with less, the strip gives way. */
const smallestGame = 120

/**
 * Whether the strip shows and how high: 64 from 720 wide, else 96. `room` is the height of the place the game sits in
 * (the window when that is the page's body) less the bar; hidden when `room` less the strip is under 120.
 */
export function layoutOf(width: number, room: number): { shown: boolean; height: 64 | 96 } {
  const height = width >= wideFrom ? 64 : 96
  return { shown: room - height >= smallestGame, height }
}
