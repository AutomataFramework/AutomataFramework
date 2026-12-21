import type { Device } from '../device/device.ts'
import type { PageFile } from '../formats/formats.ts'
import type { ControlRow, View } from '../host/host.ts'
import { padPicture } from '../pad-pictures/pad-pictures.ts'

/** The banner's slides, touch first, then the pad, then keys and mouse together (owner, D2: three slides). */
export type Slide = 'touch' | 'pad' | 'desk'
export const slides: Slide[] = ['touch', 'pad', 'desk']
export const slideOf = (device: Device): Slide => (device === 'keys' || device === 'mouse' ? 'desk' : device)

/** What has the focus on a screen: a drop-down's heading (open or closed), a slider, or anything else. */
export type FocusKind = 'open' | 'closed' | 'slider' | 'other'
/** Where the player is, as far as the controls go. */
export type Place =
  | { kind: 'talk'; choices: boolean }
  | { kind: 'play' }
  | { kind: 'join'; key: string }
  | { kind: 'replay' }
  /** A replay's video being saved: only Stop does anything. */
  | { kind: 'saving' }
  | { kind: 'menu'; back: boolean; focus: FocusKind }
  | { kind: 'splash'; skippable: boolean }
  | { kind: 'remap' }

type Marks = { languagePicked: boolean; flashSeen: boolean }

/** One way to give a hint's action: a pad picture, the text on a key cap, or a message name. */
export type HintInput = { picture: string } | { cap: string; axis?: boolean } | { word: string }
/** `label` is a message name; an empty `inputs` is a hint that is only its words. */
export type Hint = { label: string; inputs: HintInput[]; face?: string }

/** A question comes before the first screen: turn sideways (`turned`: held the wrong way), the language, or flashing. */
export const asksFirst = (seen: Marks, languages: number, page: Partial<PageFile>, turned: boolean): boolean =>
  (page.turnSideways !== false && turned) ||
  (languages > 1 && !seen.languagePicked) ||
  (page.flashingWarning !== false && !seen.flashSeen)

/** The place the player is now, read from what the shell shows. */
export function placeOf(now: {
  view: View
  talk?: { choices: boolean } | null
  capturing: string | null
  dialog: boolean
  startsInPlay: boolean
  questionFirst: boolean
  /** True when the flow gives the place now a `back` (`flow.handles('back')`), as the pause screen has. */
  flowBack: boolean
  /** False while a splash holds its skip. */
  canSkip: boolean
  focus: FocusKind
  /** True while a replay's video is being saved. */
  saving: boolean
}): Place {
  const { view } = now
  if (now.capturing !== null) return { kind: 'remap' }
  if (now.saving && view.kind === 'replay') return { kind: 'saving' }
  if (now.dialog || view.kind === 'ask') return { kind: 'menu', back: true, focus: 'other' }
  if (view.kind === 'play' && now.talk) return { kind: 'talk', choices: now.talk.choices }
  if (view.kind === 'play' || view.kind === 'replay') return { kind: view.kind }
  // Before the first screen (under "Click to try"), what comes first: a question, else the first screen.
  if (view.kind === 'none')
    return now.startsInPlay && !now.questionFirst ? { kind: 'play' } : { kind: 'menu', back: false, focus: 'other' }
  if (view.screen.layout === 'splash') return { kind: 'splash', skippable: now.canSkip }
  return { kind: 'menu', back: view.screen.back === true || now.flowBack, focus: now.focus }
}

/** A row's key as the Controls screen and the strip both show it; a stick on the four arrows is the word `arrows`. */
export const keyInput = (row: ControlRow): HintInput =>
  row.kind === 'stick' && row.key === ''
    ? { word: 'arrows' }
    : row.axis
      ? { cap: row.key, axis: true }
      : { cap: row.key }

/** A row's pad input as a picture; with none, the row's own words ("Pad 9", "Left stick up"), "–" when it has none. */
const padInput = (row: ControlRow): HintInput =>
  padPicture(row.padInput) ? { picture: row.padInput } : { cap: row.padInput === '' || row.pad === '' ? '–' : row.pad }

const caps = (...texts: string[]): HintInput[] => texts.map((cap) => ({ cap }))
const drawn = (...inputs: string[]): HintInput[] => inputs.map((picture) => ({ picture }))

/** The hints for one slide at one place (Strategy: one list per slide and place, chosen by data). */
export function hintsFor(
  slide: Slide,
  place: Place,
  rows: readonly ControlRow[],
  touch: readonly { label: string; face: string }[] = [],
): Hint[] {
  const pad = slide === 'pad'
  if (place.kind === 'talk')
    return [
      {
        label: place.choices ? 'hintChoose' : 'talkNext',
        inputs: pad ? drawn('button:0') : slide === 'desk' ? caps('Enter') : [],
      },
    ]
  if (place.kind === 'join')
    return [
      { label: 'ready', inputs: pad ? drawn('button:0') : slide === 'desk' ? caps(place.key) : [] },
      { label: 'leave', inputs: [{ word: 'hintHold' }] },
      { label: 'hintBack', inputs: pad ? drawn('button:1') : slide === 'desk' ? caps('Esc') : [] },
    ]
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
    if (slide === 'touch')
      return touch.length
        ? touch.map(({ label, face }) => ({ label, face, inputs: [] }))
        : [{ label: 'hintScreenButtons', inputs: [] }]
    const each = rows.map((row) => {
      if (pad) return { label: row.label, inputs: [padInput(row)] }
      if (row.mouse && row.key === '–') return { label: row.label, inputs: [{ word: row.mouse }] }
      const mouse: HintInput[] = row.mouse ? [{ word: 'hintOr' }, { word: row.mouse }] : []
      return { label: row.label, inputs: [keyInput(row), ...mouse] }
    })
    return [...each, { label: 'hintPause', inputs: pad ? drawn('button:9') : caps('Esc') }]
  }
  if (slide === 'touch') return [{ label: 'hintTapAButton', inputs: [] }]
  const sideways = pad ? drawn('button:14', 'button:15') : caps('←', '→')
  const back = pad ? drawn('button:1') : caps('Esc')
  const press = pad ? drawn('button:0') : caps('Enter')
  if (place.kind === 'saving') return [{ label: 'stopSaving', inputs: back }]
  if (place.kind === 'replay')
    return [
      { label: 'hintPlayPause', inputs: pad ? drawn('button:0') : caps('Space') },
      { label: 'hintJump', inputs: sideways },
      { label: 'hintSpeed', inputs: pad ? drawn('button:4', 'button:5') : caps('↑', '↓') },
      { label: 'close', inputs: back },
    ]
  // What the focused part does: a drop-down's heading opens or closes, a slider changes, anything else is chosen.
  const focused = { open: 'close', closed: 'hintOpen', slider: 'hintChange', other: 'hintChoose' }[place.focus]
  return [
    { label: 'hintMove', inputs: pad ? drawn('dpad') : caps('↑', '↓') },
    { label: focused, inputs: place.focus === 'slider' ? sideways : press },
    ...(place.back ? [{ label: 'hintBack', inputs: back }] : []),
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
