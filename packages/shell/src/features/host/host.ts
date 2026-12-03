import type { ReadableAtom, WritableAtom } from 'nanostores'
import type { Credits, Screen } from '../formats/formats.ts'
import type { Look } from '../theme/default.ts'
import type { SettingName, Settings, TouchPlace } from '../settings/settings.ts'
import type { SaveRow } from '../saves-screen/saves-screen.ts'
import type { Parts } from '../parts/parts.ts'
import type { Access } from '../access/access.ts'

/** One row of the controls list: what it does, and the key that does it now. */
export type ControlRow = {
  id: string
  label: string
  kind: 'button' | 'stick'
  /** A button's key; a stick's four keys after a swap, or empty while it is on the four arrows. */
  key: string
  pad: string
  /** The pad input as the bindings have it (`button:0`, `stick:left`), or empty: the controls banner draws it. */
  padInput: string
  /** The mouse input's message name, or empty. */
  mouse: string
  canTap: boolean
}
/** One on-screen control: the action it does, and where it sits. */
type TouchControl = { action: string; label: string; kind: 'button' | 'stick'; place: TouchPlace }

/**
 * Everything a screen's parts need from the game around them (a Facade over the shell's parts). Handed down with
 * Svelte's context under `host`. Its stores are Nano Stores, which Svelte reads with `$`.
 */
export type Host = {
  /** A word by its message name, in the language now chosen. A new function whenever the language changes. */
  t: ReadableAtom<(name: string, inputs?: Record<string, unknown>) => string>
  settings: ReadableAtom<Settings>
  set<Key extends SettingName>(name: Key, value: Settings[Key]): void
  send(event: string): void
  hasSave: ReadableAtom<boolean>
  languages: string[]
  look: Look
  /** The look under a palette (the `palette` setting): the colours change, nothing else. */
  lookAt(palette: number): Look
  /** The page has the readable font: the letters switch shows, and Help seeing turns it on. */
  readableFont: boolean
  /** The width of the stage, in px: under 600 the card is a sheet. */
  stageWidth: ReadableAtom<number>
  setStageWidth(width: number): void
  /** Keys or a pad were used (or, with `false`, a finger or mouse): a screen takes focus only for those. */
  noteKeyboard(on?: boolean): void
  /** Gives a screen just opened the focus it is still waiting for, so a key that comes first counts from there. */
  settleFocus(): void
  /** One plain sentence about what just happened (a save brought in, a controller gone), or empty. */
  notice: ReadableAtom<string>
  /** False while the screen showing holds its skip (a splash's `skipAfter`): its skip words and hint wait. */
  canSkip: ReadableAtom<boolean>
  /** Changes whenever a save is written or brought in, so the saves list draws again. */
  savesChanged: ReadableAtom<number>
  /** The four save slots, each with what the saved game holds at `paths`. */
  saves(paths: string[]): SaveRow[]
  controls: ReadableAtom<ControlRow[]>
  /** True once a pad has been used on the screens (and until a key is pressed): the key caps show pad buttons. */
  usingPad: ReadableAtom<boolean>
  /** True once the mouse has been used on the screens (and until a key is pressed): the key caps show clicks. */
  usingMouse: ReadableAtom<boolean>
  /** The action waiting for its new key ("Press a key…"), or null. */
  capturing: ReadableAtom<string | null>
  capture(action: string | null): void
  /** True when the actions that may be tapped instead of held are set to tap. */
  tapping: ReadableAtom<boolean>
  setTapping(on: boolean): void
  /** The on-screen controls, where they sit now. */
  touchControls: ReadableAtom<TouchControl[]>
  /** Which on-screen control the move-and-resize panel works on. */
  touchPick: WritableAtom<number>
  moveTouch(index: number, x: number, y: number): void
  resizeTouch(index: number, by: number): void
  resetTouch(): void
  /** Hands an on-screen control's push to the game: a button held or let go, a stick's direction. */
  touchInput(action: string, value: boolean | [number, number]): void
  credits(): Credits | undefined
  /** The Accessibility presets, cues shown as words, and putting the controls back. */
  access: Access
  assetUrl(id: string): string | undefined
  /** The pop-ups and the dialog showing over everything. */
  parts: Parts
  /** Full screen: whether the browser allows it, and whether it is on. */
  fullscreen: { can: boolean; on: ReadableAtom<boolean> }
  /** "Turn your phone sideways": showing or not, and the player's "Play upright anyway". */
  sideways: { asking: ReadableAtom<boolean>; playUpright(): void }
  /** The screen has more than one pixel per point, so the Graphics levels draw differently and its row shows. */
  sharpScreen: boolean
  /** The page lets the game buzz and the device can: a phone or tablet whose browser can vibrate it. */
  canBuzz: boolean
}

/** What the shell shows right now. */
export type View =
  | { kind: 'none' }
  | { kind: 'screen'; screen: Screen; asking?: undefined }
  | { kind: 'ask'; word: string }
  | { kind: 'play' }
