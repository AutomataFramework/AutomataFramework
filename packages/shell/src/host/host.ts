import type { Difficulty, GameScreen } from './types.ts'
export type { Difficulty, GameScreen } from './types.ts'
import type { Placed, Rect } from '../touch-layout/places.ts'
import type { ActionRow } from '../events/row.ts'
import type { Events } from '../events/bus.ts'
import type { PauseHolders } from '../events/holders.ts'
import type {
  Facing,
  QualityLevel,
  Stage,
  Action,
  SimulationHost,
  Command,
  State,
  RuleMemory,
} from '@automataframework/core'
import type { MapStore, ReadableAtom, WritableAtom } from 'nanostores'
import type { Credits, Hud, Screen } from '../formats/screen-schemas.ts'
import type { Look } from '../theme/default.ts'
import type { SettingName, Settings, TouchPlace } from '../settings/settings.ts'
import type { Parts } from '../parts/parts.ts'
import type { Access } from '../access/access.ts'
import type { Report } from '../remap/remap.ts'
import type { Has } from '../devices/device.ts'
import type { LayoutRow, TouchEdit } from '../remap/screen-types.ts'

/**
 * One row of the saves list: the slot, whether it is empty, when it was saved, and what its details read. `unread` is a
 * slot that holds a save from a newer version: it is kept, never written over. `damaged` is a save that cannot be read
 * for any other reason, and `earlier` says the row's time is the save kept before it, offered in its place. `played` is the
 * ticks played in all (60 a second) and `picture` a small JPEG or WebP data URL of the game as it was saved, both
 * already checked by core; a save made before them has no picture and its `tick` as its play time.
 */
export type SaveRow = {
  slot: string
  empty: boolean
  unread?: boolean
  damaged?: boolean
  earlier?: boolean
  savedAt: number
  values: string[]
  plus?: number
  played?: number
  picture?: string
}

/** One row of the controls list: what it does, and the key that does it now. */
export type ControlRow = {
  axis?: Action['axis']
  id: string
  label: string
  kind: 'button' | 'stick'
  /** A button's key; a stick's direction labels, or empty while it is on the four arrows. */
  key: string
  /** A button's keys, up to three, as their caps read. */
  keys: string[]
  /** The pad input in words ("Pad 1", "Left stick up"), or "–". */
  pad: string
  /** The pad input as the bindings have it (`button:0`, `stick:left`), or empty: the controls banner draws it. */
  padInput: string
  /** The mouse input's message name, or empty. */
  mouse: string
  canTap: boolean
}
/** A box's top left corner, in px. */
type Corner = { left: number; top: number }
/** One on-screen control: the action it does, and where it sits. */
type TouchControl = { axis: Action['axis']; action: string; label: string; kind: 'button' | 'stick'; place: TouchPlace }

export type OpenTalk = {
  file: string
  card: string
  line: number
  speaker: string
  words: string
  choices?: { words: string; open: boolean }[]
}

export type GamePort = {
  canPlus?: ReadableAtom<boolean>
  difficulty?: { file: Difficulty; level: ReadableAtom<string>; pick(level: string): void }
  talkLog(): readonly [string, string, true?][]
  held: ReadableAtom<boolean>
  talk: ReadableAtom<{ player: number; talk: OpenTalk } | null>
  pressed(action: string, player?: number): boolean
  down(action: string, player?: number): boolean
  state(): State<unknown>
  /** The game's rule memory for a player, read at the page file's `ruleMemory` path. */
  memory(player?: number): RuleMemory
  /** A content file by kind and id, already checked. */
  file(kind: string, id: string): unknown
  /** Sends a command. In a held local game it runs at once. Otherwise it rides the next input. */
  command(name: string, params?: Command['params'], player?: number): void
  select(): { id: string; wheel?: { items: string; kinds?: string[] | undefined } | undefined } | undefined
  badgeShare: ReturnType<typeof import('../frames/hud/show.ts').badgeClock>
  wheel: {
    player: ReadableAtom<number | undefined>
    tap(): void
    finish(use: boolean): void
    listen(aim: (x: number, y: number) => void, release: (player: number) => void): () => void
  }
  card(): void
  selected: ReadableAtom<number>
  /** The game screen that shows now. */
  open: ReadableAtom<GameScreen | null>
  /** How many steps Back would undo in the open game screen: 0 with none open, 1 for the screen, 2 with a card. */
  depth: ReadableAtom<number>
  /** Opens a game screen. False, with nothing opened, in a replay, on a menu and once the game has an outcome. */
  show(screen: GameScreen): boolean
  /** One step back: a card or a question closed, else the screen itself. */
  back(): void
  pickTab(index: number): void
  /** The tab before (-1) or after (1) the open one. Nothing on a shop or a crafting screen, or with none open. */
  tab(step: 1 | -1): void
  /** Closes whatever is open, at once. */
  close(): void
  holders: PauseHolders
}

/**
 * Everything a screen's parts need from the game around them (a Facade over the shell's parts). Handed down with
 * Svelte's context under `host`. Its stores are Nano Stores, which Svelte reads with `$`.
 */
export type Host = {
  ui: import('./extensions.ts').ShellUi
  game: GamePort
  device: ReadableAtom<import('../devices/device.ts').Device>
  hud: ReadableAtom<Hud | undefined>
  /** Returns the facing shared by all HUD readers for this drawn tick. */
  facing(): Facing | undefined
  readPath(path: string): string
  round: ReadableAtom<number>
  hudShares: WritableAtom<number[]>
  drawnTick: ReadableAtom<number>
  signBox: WritableAtom<HTMLElement | null>
  counting: ReadableAtom<{ number: number; progress: number } | null>
  online?: import('../room/session.ts').RoomSession | undefined
  local?: import('../local-input/local.ts').Local | undefined
  /** A word by its message name, in the language now chosen. A new function whenever the language changes. */
  t: ReadableAtom<(name: string, inputs?: Record<string, unknown>) => string>
  presentationFlags?: readonly import('@automataframework/core').PresentationFlag[]
  settings: ReadableAtom<Settings>
  set<Key extends SettingName>(name: Key, value: Settings[Key]): void
  /** The player picked a language on the Language screen: changes it, and after start-up asks "Keep it?". */
  changeLanguage(code: string): void
  send(event: string): void
  /** Temporary bars that changed this round, kept while the HUD is unmounted on pause. */
  changedBars: Set<Hud['items'][number]>
  hasSave: ReadableAtom<boolean>
  languages: string[]
  look: Look
  /** The look under a palette (the `palette` setting): the colours change, nothing else. */
  lookAt(palette: number, order?: number[]): Look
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
  /** True while the saving sign shows: from the moment a save is written until 350 ms after the newest one. */
  saving: ReadableAtom<boolean>
  /** True when the last save by hand or the last autosave could not be kept: the pause screen says so. */
  cannotKeep: ReadableAtom<boolean>
  /** True when no step has run since the last save, by hand or by itself: Load and Main menu then ask nothing. */
  playSaved: ReadableAtom<boolean>
  /** Saves the paused game into one of Save 1 to 3 (`1`, `2`, `3`); true when it was kept. */
  saveInto(slot: string): boolean
  /** Plays the save in `slot`. */
  load(slot: string): void
  /** Empties `slot`, leaving the others; true when it is gone. */
  deleteSave(slot: string): boolean
  controls: ReadableAtom<ControlRow[]>
  /** What the page has now (keys, a pad in use, a touch screen): a screen's part can follow each. */
  has: ReadableAtom<Has>
  /** True once a pad has been used on the screens (and until a key is pressed): the key caps show pad buttons. */
  usingPad: ReadableAtom<boolean>
  /** True once the mouse has been used on the screens (and until a key is pressed): the key caps show clicks. */
  usingMouse: ReadableAtom<boolean>
  /** The action waiting for its new key ("Press a key…"), or null. */
  capturing: ReadableAtom<string | null>
  /** Which of its keys the waiting action is waiting for: its key count when a key is being added. */
  capturePlace: ReadableAtom<number>
  /** Starts `action` waiting for a new input in key place `at` (default its first), or stops the wait with null. */
  capture(action: string | null, at?: number): void
  /** One sentence on what the last change on the Controls screen did, or empty. */
  conflict?: ReadableAtom<number | undefined>
  controlStatus: ReadableAtom<string>
  /** Says what a change did on the Controls screen (`null` clears the line). */
  reportControls(report: Report | null): void
  /** The controls file's ready-made layouts (none when it lists none), and the one in use. */
  layouts: LayoutRow[]
  layoutInUse: ReadableAtom<string>
  /** Gives player 1 a layout's keys, pad, mouse, taps and early times (the others the file's own), and says so. */
  useLayout(id: string): void
  /** Puts one action's keys, pad, mouse and tap back to how they came, and says so. */
  resetAction(action?: string): void
  /** True when the actions that may be tapped instead of held are set to tap. */
  tapping: ReadableAtom<boolean>
  setTap(action: string, on: boolean, player: number): void
  setTapping(on: boolean): void
  /** The on-screen controls, where they are kept (in the editor, drafted); `touchDrawn` is where they are drawn. */
  touchControls: ReadableAtom<TouchControl[]>
  touchShown: ReadableAtom<boolean>
  touchDrawn: ReadableAtom<TouchControl[]>
  /** The word or letter visible on each mounted button, keyed by action for the touch legend. */
  touchFaces: MapStore<Record<string, string>>
  /** Where the on-screen stick sits, from the controls file: at its home, or under the thumb for each hold. */
  touchStick: 'fixed' | 'floating'
  /** Which on-screen control the move-and-resize panel works on. */
  touchPick: WritableAtom<number>
  /** Moves a control's middle to `x`, `y`, in px in its box. */
  moveTouch(index: number, x: number, y: number): void
  /** Moves a control `dx`, `dy` px from where it is kept (a move button: 8 px). */
  nudgeTouch(index: number, dx: number, dy: number): void
  resizeTouch(index: number, by: number): void
  resetTouch(): void
  /** The layout editor: nothing is kept until `save`; `cancel` (or leaving it any other way) keeps nothing. */
  touchEdit: TouchEdit
  /** Hands an on-screen control's push to the game: a button held or let go, a stick's direction. */
  touchInput(action: string, value: boolean | [number, number]): void
  /** Step 10a: the game's own context (its hints, how long `next` is held), its newest tick, and how it is shown now. */
  hints: {
    shakesItself?(): boolean
    toPage: Stage['toPage']
    own: SimulationHost
    tick(): number
    view(): { scale: number; canvas: Corner; view: Corner; uncovered?: Corner & { right: number; bottom: number } }
  }
  attributions?: readonly string[] | undefined
  credits(): Credits | undefined
  /** The Accessibility presets, cues shown as words, and putting the controls back. */
  access: Access
  assetUrl(id: string): string | undefined
  /** The pop-ups and the dialog showing over everything. */
  parts: Parts
  /** Full screen: whether the browser allows it, and whether it is on. */
  fullscreen: { can: boolean; on: ReadableAtom<boolean> }
  turn: ReturnType<typeof import('../turns/turn.ts').watchTurn>
  /** "Turn your phone sideways": showing or not, and the player's "Play upright anyway". */
  sideways: { asking: ReadableAtom<boolean>; playUpright(): void }
  lowered?: import('@automataframework/core').LookPort['lowered']
  qualities?: readonly QualityLevel[] | undefined
  /** The screen has more than one pixel per point, so the Graphics levels draw differently and its row shows. */
  sharpScreen: boolean
  actionRow: {
    update(): void
    read(): ActionRow | undefined
    placedButtons(boxes: Map<Placed, Rect>): void
  }
  placedHud(element: HTMLElement): void
  picture(): HTMLElement
  events: Events
  /** The page lets the game buzz and the device can: a phone or tablet whose browser can vibrate it. */
  canBuzz: boolean
  /** The replay's viewer: what its bar reads, and the one table of commands the bar, keys and pad call. */
  replay: Replay
  /** True while a finished round is kept to watch again: a button whose `when` is `has-replay` shows. */
  hasReplay: ReadableAtom<boolean>
  /** What has the focus on a screen, so the controls strip says what it does: a drop-down's heading, a slider, else. */
  focusKind: WritableAtom<'open' | 'closed' | 'slider' | 'other'>
  /** Where a saved video or picture of the replay goes. */
  saveFiles: import('@automataframework/core').HostAbilities['saveFiles']
  destination: string
  /** Saves the replay as a video, or the moment shown as a picture. */
  film: Film
}

/**
 * Saving a replay (board 4b): the moment shown as a PNG, or the whole round as an MP4, through `files`. `saving` is how
 * far a video has got, in ticks, or null; `saved` what was just saved, for two seconds.
 */
export type Film = {
  shown?: import('../frames/shown.ts').ShownFrame | undefined
  /** The browser can make an H.264 video of the canvas: else the film camera is not shown. Known after `check`. */
  canVideo: ReadableAtom<boolean>
  saving: ReadableAtom<{ done: number; all: number } | null>
  savedGameOnly: ReadableAtom<boolean>
  saved: ReadableAtom<'video' | 'picture' | null>
  check(): Promise<void>
  saveVideo(): Promise<void>
  savePicture(): Promise<void>
  /** Ends the video being made at once: nothing is saved. */
  stop(): void
}

/** A replay's bar: playing, paused or ended; the ticks it runs between and the one shown; its speed; its dots. */
type Replay = {
  mode: ReadableAtom<'playing' | 'paused' | 'ended'>
  at: ReadableAtom<{ first: number; now: number; last: number }>
  speed: ReadableAtom<'slow' | 'normal' | 'fast'>
  marks: ReadableAtom<number[]>
  command(
    name: 'play-or-pause' | 'jump-back' | 'jump-forward' | 'slower' | 'faster' | 'close' | 'go-to',
    tick?: number,
  ): void
}

/** What the shell shows right now. */
export type View =
  | { kind: 'none' }
  | { kind: 'screen'; screen: Screen; paused?: boolean; asking?: undefined }
  | { kind: 'ask'; word: string }
  | { kind: 'play' }
  | { kind: 'replay' }
