# The controls banner: a strip under the game that says how to play, for the device in use

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to carry out the plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking. Where superpowers and the repo's rules differ, the rules win.

This spec is a doc (lane 1) and merges on green once its plan audit passes. The build is three units, one pull
request each, in three repos (table under "Units"). Staged because the approach is not obvious (brief, "Suggested
shape") and the build waits on other work (Framework #104) and on two owner decisions (below). Spec and plan: this
plan session (Fable 5.2, medium). Plan audit: Opus 5.5, medium, a fresh thread. Builders and fixes: Opus 5.5, medium.
The one review of each lane 2 unit: Fable 5.2, medium. The owner's 2026-12-01 17:21 UTC rule covers the merges.

Sources: the owner's asks of 2026-12-02 (13:32 UTC "have a banner under examples with controls, have it a carousel
for each input method starting with current device type"; 14:00 UTC, context sensitive: the current device and the
current screen, switching live; 14:35 UTC card, pad hints as pictures we draw ourselves, words where there is none);
the brief `controls-banner/brief.md` in the project's files; project memory `controls-banner-notes` and
`old-template-ports` (what the old template did; nothing is ported); `owner-rules.md`; `REVIEW.md` (no lessons yet).
Read at `main` d053a6d and #104's head 82c7de2, 2026-12-02T14:56Z.

**Goal:** a game shown on a web page can ask, in its page file, for a strip under it that shows the controls for the
device in the player's hands and the screen they are on, as a carousel with one slide per way to play.

**Architecture:** three small parts in the shell, each one job. A device watcher (Observer) holds one store, "which
device was used last", for the whole page. A pure function turns "which slide, which place, which bindings" into a
list of hints (the bindings are read from the same rows the Controls screen shows, never copied). A Svelte part
draws the carousel under the game's box and follows both stores. The page file switches it on, as it does the top
bar (data-driven, off unless asked).

**Tech stack:** Svelte 5, Nano Stores, Paraglide words (English and Spanish), a native scroller with CSS scroll-snap,
inline SVG. No new dependency.

## Product decisions (both answered by the owner, 2026-12-02)

- **D1, the shell's line budget: it stays at 5300.** The owner said "split up the shell" (15:39 UTC) and chose
  "Keep 5300" on the card (15:46 UTC). The shell is at 5267 of 5300 lines on `main` and this feature is about 400
  lines (table under "Files"), so the build waits for the shell split ("Split up the shell", spec on
  `claude/project-thread-nxarzy`) and lands in the split shell. The build changes no budget number. Where the split
  moves a file named here, the build follows the split's layout and says so in its pull request.
- **D2, three slides or four: three** (card, 15:47 UTC): Touch, Gamepad, Keyboard and mouse. With four, a game
  played with keys and the mouse together (walk on keys, click to act) would flip the strip between two slides on
  every click. Three has no such case, shows a key and its click side by side ("Space or Right click"), and matches
  the owner's own grouping ("touch first, then gamepad, then keyboard and mouse").

## Outcome

Under each example there is one calm strip. On a phone it says "Use the buttons on the screen". Pick up a gamepad and
it slides to the gamepad's own buttons, drawn as the buttons look. Press a key and it slides to the keys. On the
menu it says how to move, choose and go back; in play it lists the game's own actions with the keys the player has
now, a remap included. Previous and Next show the other ways to play. A game that does not ask has no strip.

## Acceptance criteria (the stop condition; each is a test, a measured number, or a picture the reviewer reads)

Unit 1, Framework:

1. **On when asked, off by default.** With `"controlsBanner": true` in the page file, a strip (a page region named
   "Controls") shows under the game on the small phone, tablet and computer profiles. Without it there is no strip
   and the game's box is as it is today.
2. **Under, never over.** Measured at the three sizes: the strip's top is at or below the canvas's bottom (1 px
   slack), the top bar's bottom at or above the canvas's top, and no two controls of the strip, the bar, the HUD or
   the on-screen controls overlap.
3. **A fixed height, so the game never resizes while it runs.** 64 px when the page part the game sits in is 720 px
   wide or more, 96 px when narrower; it does not change with the slide, the screen or the language.
4. **It gives way when there is no room.** When the game's box would be under 120 px high with the strip, there is
   no strip and the box takes the room (today's site frame on a small phone, 325 by 182, is this case).
5. **It opens on the device in use:** the Touch slide where the main pointer is a finger (phone, tablet), the
   Keyboard and mouse slide elsewhere.
6. **It follows the device, live.** A key press, a mouse press or scroll, a touch on the screen, a pad button or a
   stick pushed past 0.25 moves the strip to that device's slide within 1 second; a mouse move does too from the
   Touch or Gamepad slide. A held key's repeats, a resting stick and the mouse events a browser makes up after a
   touch do not move it.
7. **Using the strip is not using a device.** A click, tap or key on the strip's own buttons never moves it to
   another slide, and leaves no focus on it after a click or tap: Space then plays the game. Nor is it a remap's
   new input: while an action waits for its key, a click, scroll or key on the strip changes no binding and the
   action still waits.
8. **A pad that goes away.** With the Gamepad slide in use, 1 second after the last pad is unplugged the strip goes
   back to the slide it opened on; a pad plugged back in and pressed brings it back.
9. **It shows the current screen's controls.** In play: each of the game's actions with the input the first player
   has now, then Pause. On a menu: Move, Choose, Back where the screen has a way back (its own Back button, or a
   `back` in the flow, as the pause screen has), and Change where it has a slider (steps are two buttons: they are
   reached with Move and pressed with Choose). On a splash: Skip. While a remap waits for its key: how to leave it as
   it was. On the Touch slide these read "Use the buttons on the screen" in play, "Tap a button" on a menu, "Skip:
   tap anywhere" on a splash and "Leave it as it was: tap it again" in a waiting remap. Before the first screen
   (under "Click to try") it shows what the first screen will.
10. **After a remap, the new key.** Giving an action a new key, pad button or click on the Controls screen changes
    its hint at once, the swapped action's too (#104's swap), with no reload.
11. **Pad pictures.** A, B, X, Y, the bumpers, the triggers, Start, both sticks, a stick press and the d-pad (whole,
    and each way) show as pictures drawn in the shell; any other pad input shows its words. Each picture is read
    out by its name ("A button").
12. **Three ways to change the slide:** a swipe, the Previous and Next buttons (44 px or more each way, dimmed and
    not pressable at each end), and the left and right arrow keys while the focus is in the strip. Those arrow keys
    reach neither the menu nor the game.
13. **English and Spanish,** following a language change at once. On the small phone in Spanish no hint is cut off
    without a way to reach it (a slide's hints scroll sideways inside the slide) and nothing overlaps.
14. **Keyboard alone:** Tab reaches Previous and Next; the focus ring shows only for keyboard focus; a screen reader
    hears the region "Controls", each slide by its name, and which slide is in use.
15. **One answer to "which device".** The Controls screen's key caps and the strip never disagree: both read the one
    device store.
16. **The checks:** lint, typecheck, the unit tests, the line budget the split shell sets (D1), and a
    journey for each of 1 to 15 on the device matrix, each a row in `docs/superpowers/features.md`. Journeys that
    watch the strip move look twice, about 0.5 s and 3.5 s after the input (owner, 2026-12-02 02:25 UTC).

Unit 2, Examples:

17. Every example's page file asks for the strip, `tests/harness/frame.test.ts` fails for one that does not, and a
    harness journey shows, for each example at the three sizes, the strip under the game on the right slide.

Unit 3, Site:

18. The frame around an example keeps the game's picture 16 by 9 and adds the bar's 52 px and the strip's height
    below it (96 px under 720 px wide, 64 px from there), measured at the three sizes: no black band over 2 px above
    or below the picture, and the strip shows in the frame on the small phone.

## Boundaries

- Not built: a screen file listing its own hints (no screen needs it: the shell works them out from the screen's own
  parts; an idea for later); pad pictures on the Controls screen's key caps; PlayStation or Nintendo lettering (the
  pictures use the standard layout's A, B, X, Y by place); the strip following the Bigger text setting (a fixed
  height keeps the game still; the bar does not follow it either); hints for a second player (the strip shows
  player 1, as the Controls screen does); hold-to-repeat, the back gesture and the other template parts the owner
  placed at later steps (`old-template-ports`).
- Not taken from the old template: its rule that a touch does not change the device while a menu is open. Here the
  device store only moves the strip and the key caps, and nothing sits under the finger that could jump.
- Core is not changed. `readInputs().lastUsed()` stays as it is, for games; the shell's store is for the page.
- Budget: Unit 1 about 3 hours of builder time, Units 2 and 3 under 1 hour each. Overrun is twice that (Settings).

## Units

| Unit | Repo, lane | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|
| CB-1 | Framework, lane 2 (`packages/shell/`) | the shell split merged (D1). Met: #104 merged, this spec merged, D2 answered (three slides) | the files under "Files" | the strip, switched on by `controlsBanner` | criteria 1 to 16 |
| CB-2 | Examples, lane 2 (root `package.json`) | CB-1 merged and its `preview` packages on npm | each example's `public/config/page.json`, `tests/harness/frame.test.ts`, one harness journey, the four `@automataframework/*` versions | every example shows the strip | criterion 17 |
| CB-3 | Site, lane 2 (`src/`) | CB-2 merged and on the Examples preview Worker | `src/styles.css` (`.examples .frame`, `.examples iframe`), its test | the frame fits bar, game and strip | criterion 18 |

CB-2 and CB-3 are small and their approach is plain, so each builder writes its own short plan in its pull request
body from the criteria above; CB-2 follows Examples #62 (the top bar's switch-on), and both use their repo's
`this-repo` and `verify` skills. The rest of this document plans CB-1.

## Reaches (CB-1; Graphify at 44dce83, which is 12 hours behind `main`, so every file below was also read at d053a6d)

- `start/start.ts` `begin()`: the only caller of `openTopBar`, `createTouchState`, `createNavigator`, `makeHost`. It
  gains the watcher and the strip. Its only caller is `startGame`.
- `touch-controls/state.ts` `createTouchState`: `usingPad` and `usingMouse` become views of the device store. Read by
  `start/host.ts` (handed to `screens/List.svelte` as `host.usingPad`, `host.usingMouse`) and written by
  `navigate/navigate.ts` `padFrame` (the write goes; `shown` stays as it is).
- `start/host.ts` `controls` rows (`ControlRow` in `host/host.ts`): read by `screens/List.svelte`; the strip is its
  second reader. The row gains the raw pad input. #104 changes this file: build on it once merged.
- `remap/capture.ts` `createCapture` (one caller, `begin()`): its window listeners for `keydown`, `pointerdown` and
  `wheel` are on the capture phase, so they run before the strip can stop anything. It takes the same `ignore` as
  the watcher. Guarded by `remap.test.ts` and the `inputs.spec.ts` remap journeys.
- `tests/lib/fixture.ts`: read by every journey. It gains `framed` (moved from `top-bar.spec.ts`, with a way to keep
  the game's own start), `padHold` exported (#104 exports it), and two small helpers, a stick push and an unplug,
  that set the stand-in's `axes` and `connected` through `window.__pad`.
- `formats/formats.ts` `pageSchema`: tested by `tests/features/formats/` and read by `tools`' `automata check`
  through `defineShellKinds`; a new optional key breaks neither.
- Readers of the whole folder: `scripts/check-line-budgets.ts`, `tests/no-content.test.ts`,
  `tests/dimension-names.test.ts`, `tests/feature-map.test.ts` (queue row FI-2-r: name every reader, not only callers).
- Tests that guard what moves: unit `remap.test.ts`, `touch-controls/`; journeys `inputs.spec.ts` (key caps follow
  pad and mouse), `top-bar.spec.ts` (the box under the bar), `menus.spec.ts`, `settings.spec.ts`, `access.spec.ts`.
- Screens: every screen of a game that asks (the strip is outside the game's box); the Controls screen's key caps.

## Global constraints

- Names in full words (`currentDevice`, not `dev`); nothing here has a 2D and a 3D form, so no suffix.
- Copy passes the drunk-grandma test and is exactly the table under "Words"; a builder who needs a new word stops
  and says so.
- Touch first, then gamepad, then keyboard and mouse: the slides are in that order.
- Patterns, named in the pull request: Observer (the device store; the strip and the key caps hear it), Strategy
  (one hint list per slide and place, chosen by data), Facade (`Host` stays the screens' one door), Command (bindings
  map inputs to actions; the strip reads them and never writes).
- One command per Bash call; commits authored by McThayDT with a `Checked:` line; no retries of a test to get green.
- The preview test game does not switch the strip on (every other journey would resize); `verify` drives a local
  copy with the page file, as `top-bar.spec.ts` does, and CB-2's preview shows it for real.

## Files (CB-1)

| File | Job | About |
|---|---|---|
| `packages/shell/src/features/device/device.ts` (new) | the device store and its rules | 70 lines |
| `packages/shell/src/features/controls-banner/hints.ts` (new) | place, layout and the hint lists; pure | 100 |
| `packages/shell/src/features/controls-banner/pad-pictures.ts` (new) | pad input to its SVG and its name | 70 |
| `packages/shell/src/features/controls-banner/ControlsBanner.svelte` (new) | the carousel | 140 |
| `start/start.ts`, `touch-controls/state.ts`, `navigate/navigate.ts`, `host/host.ts`, `start/host.ts`, `screens/List.svelte`, `formats/formats.ts`, `remap/capture.ts` | wiring | 30 |
| `packages/shell/messages/en.json`, `es.json`, then `pnpm --filter @automataframework/shell compile:words` | the words (not counted in the budget) | |
| `scripts/check-line-budgets.ts` | no change (D1: the limit stays; the split shell sets its own) | 0 |
| tests: `packages/shell/tests/features/device/device.test.ts`, `tests/features/controls-banner/{hints,pad-pictures}.test.ts`, `tests/journeys/controls-banner.spec.ts`, `tests/lib/fixture.ts` (the helpers under "Reaches"); `docs/superpowers/features.md` | | |

## Words (exact; names are message names in `messages/`)

| Name | English | Spanish |
|---|---|---|
| `deviceTouch` | Touch | Táctil |
| `devicePad` | Gamepad | Mando |
| `deviceDesk` | Keyboard and mouse | Teclado y ratón |
| `deviceInUse` | in use | en uso |
| `previousControls` | Previous | Anterior |
| `nextControls` | Next | Siguiente |
| `hintScreenButtons` | Use the buttons on the screen | Usa los botones de la pantalla |
| `hintTapAButton` | Tap a button | Toca un botón |
| `tapAnywhere` | Tap anywhere | Toca donde quieras |
| `tapItAgain` | Tap it again | Tócalo otra vez |
| `hintMove` | Move | Mover |
| `hintChoose` | Choose | Elegir |
| `hintBack` | Back | Atrás |
| `hintChange` | Change | Cambiar |
| `hintPause` | Pause | Pausa |
| `hintSkip` | Skip | Saltar |
| `hintKeepKey` | Leave it as it was | Dejarlo como estaba |
| `hintOr` | or | o |
| `anyKey` | Any key | Cualquier tecla |
| `anyButton` | Any button | Cualquier botón |
| `padA`, `padB`, `padX`, `padY` | A button, B button, X button, Y button | Botón A, Botón B, Botón X, Botón Y |
| `padLeftBumper`, `padRightBumper` | Left bumper, Right bumper | Botón superior izquierdo, Botón superior derecho |
| `padLeftTrigger`, `padRightTrigger` | Left trigger, Right trigger | Gatillo izquierdo, Gatillo derecho |
| `padStart` | Start | Start |
| `padLeftStick`, `padRightStick` | Left stick, Right stick | Palanca izquierda, Palanca derecha |
| `padLeftStickPress`, `padRightStickPress` | Press the left stick, Press the right stick | Pulsa la palanca izquierda, Pulsa la palanca derecha |
| `padDpad`, `padDpadUp`, `padDpadDown`, `padDpadLeft`, `padDpadRight` | D-pad, D-pad up, D-pad down, D-pad left, D-pad right | Cruceta, Cruceta arriba, Cruceta abajo, Cruceta izquierda, Cruceta derecha |

Existing words are reused where they fit: `controls` ("Controls") names the region, `arrows`, and the mouse words
such as `clickRight`. `back` is a button's own label and stays apart from `hintBack`.

## Review focus (what the criteria imply but would not exercise by themselves; each has its test in a task below)

1. A game with no controls file that asks for the strip: play shows Pause alone on Gamepad and Keyboard and mouse,
   and nothing fails (Task 4).
2. Eight actions with long Spanish names on a 320 px wide page: the hints scroll inside their slide, the height
   stays 96 px, and Previous and Next stay clear (Task 6).
3. A tablet with a keyboard, or a touch laptop: a touch, then the mouse events the browser makes up within 800 ms,
   stays on Touch; a real key goes to Keyboard and mouse (Task 2).
4. An action with no key, or none on the pad, after a swap leaves it empty: its hint shows "–", never a blank chip
   (Task 4).
5. A click on Next, then Space, in play: the game's action fires once and the slide does not move again (Task 6).

---

## Plan (CB-1)

Before Task 1: load `staged-path`, `build`, `this-repo`, `verify`, `visual-check`; read this spec, its plan audits,
`owner-rules.md`; ask Graphify for the reaches again at the commit built on and write them under `## Reaches` in the
body; keep the live-state file. Each task ends with its unit tests, `pnpm lint` and `pnpm typecheck` green and a
commit.

### Task 1: the page key and the words

**Files:** modify `formats/formats.ts` (`pageSchema`), `messages/en.json`,
`messages/es.json`; compiled words; test `packages/shell/tests/features/formats/` (the page kind's test file, or
`page.test.ts` beside it if none covers the page kind).

**Produces:** `PageFile['controlsBanner']?: boolean`; every word in "Words".

- [ ] Write the failing tests: a page file with `"controlsBanner": true` passes; `"controlsBanner": "yes"` is named
  with its file and line; every name in "Words" is in both `en.json` and `es.json` with exactly that text.
- [ ] Run them: they fail (unknown key under `strictObject`; words missing).
- [ ] Add `controlsBanner: z.boolean().optional()` with the comment "Off unless true. A strip under the game with the
  controls for the device in use, for a game shown on a web page such as an example."; add the words; run
  `compile:words`. The line budget is not touched (D1).
- [ ] Run them: they pass. Commit.

### Task 2: the device store

**Files:** create `features/device/device.ts`; test `tests/features/device/device.test.ts`; modify
`touch-controls/state.ts`, `navigate/navigate.ts`, `start/start.ts`.

**Produces:**

```ts
export type Device = 'touch' | 'pad' | 'keys' | 'mouse'
export function watchDevice(options: {
  events: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>
  pads(): (Gamepad | null)[]
  now(): number
  /** True where the main pointer is a finger: the store starts on 'touch', else on 'keys'. */
  coarse: boolean
  /** True for an event that is not a use of a device: one on the strip's own parts. */
  ignore?(event: Event): boolean
}): { device: ReadableAtom<Device>; poll(): void; stop(): void }
```

The rules, all in this file, each a named constant: listeners are on the capture phase (a key that goes to a waiting
remap still counts, as `state.ts` does now). `keydown` that is not a repeat sets `keys`. A `pointerdown` of type
`touch` or `pen` sets `touch`; of type `mouse` sets `mouse`; `wheel` sets `mouse`. A `pointermove` of type `mouse`
that moved 4 px or more sets `mouse` only while the store is `touch` or `pad`. Any mouse event within 800 ms of a
touch event is dropped. `poll()` (called once a drawn frame) sets `pad` on the frame a connected pad goes from idle
to busy, busy being a button pressed or an axis past 0.25. While the store is `pad` and no pad has been connected
for 1000 ms, it goes back to its starting value. The store is set only when the value differs.

- [ ] Write the failing tests with a stand-in `events`, `pads` and `now`: the start value for `coarse` true and
  false; each rule above, one test each, with the numbers at their edges (0.25 does not count and 0.26 does; 3 px
  does not and 4 px does; 799 ms is dropped and 801 ms counts; 999 ms keeps `pad` and 1000 ms falls back); a key
  repeat changes nothing; a stick held past 0.25 counts once, so a key after it stays `keys`; an ignored event
  changes nothing; the store's listener is called only on a change; `stop()` removes every listener. Review focus 3
  is the 800 ms pair followed by a real key.
- [ ] Run: they fail (no such file).
- [ ] Implement `watchDevice`.
- [ ] In `createTouchState(actions, settings, device)`: `usingPad` is `computed(device, (now) => now === 'pad')`,
  `usingMouse` is `computed(device, (now) => now === 'mouse')`, and their own window listeners go; `shown` and its
  listeners stay untouched. In `navigate.ts` drop `usingPad` from the `touch` option and its `set(true)`. In
  `start.ts` make the watcher before the touch state, named `currentDevice` (`begin()` already has a `device`, the
  loading screen's language) (`events: window`, `pads` as the pad reader gets them,
  `now: () => performance.now()`, `coarse` from `matchMedia('(pointer: coarse)')`) and call `currentDevice.poll()`
  in the navigator's `drawn`.
- [ ] Run the unit tests and the journeys `inputs.spec.ts`, `settings.spec.ts`, `menus.spec.ts` on computer and
  small phone: all pass with no test edited. A journey that fails here is a finding to report, not a test to change.
  Commit.

### Task 3: the pad pictures

**Files:** create `features/controls-banner/pad-pictures.ts`; test `tests/features/controls-banner/pad-pictures.test.ts`.

**Produces:** `padPicture(input: string): { svg: string; word: string } | undefined`, where `word` is a message name
from "Words". Covered inputs: `button:0` to `button:7`, `button:9` to `button:15`, `stick:left`, `stick:right`,
`dpad`. Everything else (`button:8`, `button:16` and up, `axis:…`) is `undefined`, and the caller shows `padName`.

Drawing rules: one `viewBox="0 0 24 24"` SVG each, `aria-hidden="true"`, drawn with `currentColor` only. Face buttons
are a filled circle with the letter cut out; bumpers a wide rounded bar with LB or RB; triggers the same, taller,
with LT or RT; Start a small pill with three lines; a stick a ring with a filled centre and L or R; a stick press
the same with a down arrow; the d-pad a plus, and each way the plus with that arm filled.

- [ ] Write the failing tests: each covered input gives an SVG that parses, has the 24 box and `aria-hidden`, and a
  `word` that is in `en.json`; no two covered inputs share an SVG; the four not-covered examples give `undefined`.
- [ ] Run: fail. Implement. Run: pass. Commit.

### Task 4: the hints

**Files:** create `features/controls-banner/hints.ts`; test `tests/features/controls-banner/hints.test.ts`; modify
`host/host.ts` (export `ControlRow`, add `padInput: string`, the raw pad input or `''`), `start/host.ts` (fill it),
`screens/List.svelte` (take a stick's key text from the helper below, so the rule lives once).

**Produces:**

```ts
export type Slide = 'touch' | 'pad' | 'desk'
export const slides: Slide[] = ['touch', 'pad', 'desk']
export const slideOf = (device: Device): Slide => (device === 'keys' || device === 'mouse' ? 'desk' : device)
export type Place =
  | { kind: 'play' }
  | { kind: 'menu'; back: boolean; changes: boolean }
  | { kind: 'splash' }
  | { kind: 'remap' }
/** One way to give a hint's action: a pad picture, the text on a key cap, or a message name. */
export type HintInput = { picture: string } | { cap: string } | { word: string }
/** `label` is a message name; an empty `inputs` is a hint that is only its words. */
export type Hint = { label: string; inputs: HintInput[] }
export function placeOf(now: {
  view: View
  capturing: string | null
  dialog: boolean
  startsInPlay: boolean
  /** True when the flow gives the place now a `back` (`flow.handles('back')`), as the pause screen has. */
  flowBack: boolean
}): Place
export function hintsFor(slide: Slide, place: Place, rows: ControlRow[]): Hint[]
/** A row's key as the Controls screen and the strip both show it; a stick on the four arrows is the word `arrows`. */
export function keyInput(row: ControlRow): HintInput
/**
 * Whether the strip shows and how high: 64 from 720 wide, else 96. `room` is the height of the place the game sits
 * in (the window when that is the page's body) less the bar; hidden when `room` less the strip is under 120.
 */
export function layoutOf(width: number, room: number): { shown: boolean; height: 64 | 96 }
```

`placeOf`: a remap waiting is `remap`; a dialog is `menu` with `back` true; view `play` is `play`; view `none` is
`play` when the game starts in play, else `menu` with neither; a splash screen is `splash`; an `ask` is `menu` with
`back` true; any other screen is `menu` with `back` true when the screen's own `back` is true or `flowBack` is, and
`changes` true only when it has a slider (not for steps: on a screen the left and right arrows and the d-pad change
a value only on a slider, `Shell.svelte` `keydown` and `padPress`).

`hintsFor`, the whole table:

| Place | Touch | Gamepad | Keyboard and mouse |
|---|---|---|---|
| play | `hintScreenButtons` | each row: its label, `padInput` as a picture (words when no picture, "–" when empty); then `hintPause`: `button:9` | each row: its label, `keyInput`, and its mouse word after `hintOr` when it has one; then `hintPause`: Esc |
| menu | `hintTapAButton` | `hintMove`: `dpad`; `hintChoose`: `button:0`; `hintBack`: `button:1` if `back`; `hintChange`: `button:14`, `button:15` if `changes` | `hintMove`: ↑ ↓; `hintChoose`: Enter; `hintBack`: Esc if `back`; `hintChange`: ← → if `changes` |
| splash | `hintSkip`: `tapAnywhere` (the whole splash is one tap target) | `hintSkip`: `anyButton` | `hintSkip`: `anyKey` |
| remap | `hintKeepKey`: `tapItAgain` (a tap on the waiting key cap stops the wait, `List.svelte`) | `hintKeepKey`: `button:1` | `hintKeepKey`: Esc |

- [ ] Write the failing tests: `placeOf` for each line above, with a steps-only screen (no Change), a slider screen
  (Change), a screen with its own Back, and the pause screen's case (no Back button, `flowBack` true: Back shows);
  `layoutOf` for the body's case too (a 1280 by 720 window with the bar: room 668, shown, 64 high) and today's small
  site frame (325 wide, room 130: hidden); `hintsFor` for each of the twelve cells, with the
  example's two actions (move on the arrows, left stick and scroll; paint on Space, A and right click) as rows; the
  rows after a swap ("Left Space, right →, up ↑, down ↓") come through word for word; review focus 1 (no rows) and 4
  (a row with `key` "–" and `padInput` `''`); `slideOf` for the four devices; `layoutOf` at 719 and 720 wide and at
  119 and 120 of box height.
- [ ] Run: fail. Implement. Run: pass, with `remap.test.ts` and the `inputs.spec.ts` journey still green (the
  Controls screen shows "Arrows" as before). Commit.

### Task 5: the strip

**Files:** create `features/controls-banner/ControlsBanner.svelte`; modify `start/start.ts`, `remap/capture.ts`.

**Consumes:** `watchDevice`'s `device`, `slides`, `slideOf`, `placeOf`, `hintsFor`, `layoutOf`, `padPicture`,
`padName`, `host.controls`, `host.t`, `host.capturing`, `host.parts.dialog`, `navigator.view`, `flow.handles('back')`.

**Produces:** in `start.ts`, after the host is made and only when `page.controlsBanner === true`: an element at the
end of `root` holding the mounted component, placed as the box is: `position:fixed` when `root` is the page's body
(every example, and the test game, calls `startGame(game)` with no root), `position:absolute` otherwise, with
`left:0; right:0; bottom:0`. `box.style.bottom` is set to the strip's height (0 when hidden).

The room is measured where the box really sits. When `root` is the body, the body holds nothing in flow and its
`clientHeight` is 0, so the size is the window's: `document.documentElement.clientWidth` and `clientHeight`, kept
right by the window's `resize`. Otherwise it is `root.clientWidth` and `clientHeight`, kept right by a
`ResizeObserver` on `root`. Either way the layout is `layoutOf(width, height - barHeight)`.

One `ignore`, "the event's target is inside that element", goes to both the watcher and `createCapture`: capture's
three window listeners return at once for such an event, before `preventDefault`, so a waiting remap neither takes
it nor stops waiting. The element is made before `createCapture` so both can be handed it (the component is mounted
into it later, once the host is there).

The part, top to bottom: a `section` with `aria-label` from the word `controls`, `data-device` (the store) and `data-slide`
(the slide showing). Inside: the Previous button, the scroller, the Next button. The scroller is a row of three
slides, each the scroller's full width, with `scroll-snap-type: x mandatory`, no scrollbar drawn, and
`overscroll-behavior-x: contain`. Each slide is `role="group"`, `aria-roledescription="slide"`, named by its device
word, with `aria-current="true"` and a small dot (read out as `deviceInUse`) when it is the device in use; it holds
the device's name, then its hints in one line. A line too long for its slide can be swiped or scrolled sideways by
the person, inside the slide (it never moves on its own), and its right edge fades to show there is more. A hint is its label, then its inputs: a picture (with its name for a screen reader), a key cap, or words.

Behaviour: when the device store changes, the scroller goes to `slideOf(device)`, smoothly, or at once when the
game's Less motion setting or the browser's reduced-motion is on. `data-slide` follows the scroller (`scrollend`,
with a `scroll` fallback), so a swipe updates it. Previous and Next move one slide and are `disabled` at the ends.
Left and right arrow keys inside the section do the same. Every key event inside the section stops there
(`stopPropagation`), and `mousedown` on the two buttons is prevented so a click leaves no focus, both as the top bar
and "Click to try" already do. Colours and type are the top bar's (`#14141c` ground, white words, `#ffd23f` focus
ring 3 px, `system-ui`), 15 px words, key caps as a 1 px outlined box.

- [ ] Add to `tests/journeys/controls-banner.spec.ts` the journeys for criteria 1 to 5 (the `framed` helper moves from
  `top-bar.spec.ts` to `tests/lib/fixture.ts` so both use it, with an option to keep the game's own start instead of
  forcing play, for the menu and splash journeys). The journey for criterion 1 opens the game as the examples do,
  on the page's body, and one more opens it in a sized `root` part. Run: they fail (no region named "Controls").
- [ ] Build the part and the wiring until they pass on computer and small phone. Commit.

### Task 6: the journeys, the feature map and the walk

**Files:** `tests/journeys/controls-banner.spec.ts`, `docs/superpowers/features.md`.

- [ ] Write the remaining journeys, each failing first where the behaviour is not there yet, one per criterion 6 to
  15, using `padStandIn`, `padPress`, `padHold` and the new stick-push and unplug helpers in `tests/lib/fixture.ts`
  for the pad: a remap waits ("Press a key…" shows), Next is clicked, a scroll is made over the strip and an arrow
  key is pressed with the focus in it, and the binding is unchanged and "Press a key…" still shows; then the four
  inputs each move the slide (read
  `data-slide` about 0.5 s and 3.5 s after); a held key and a resting stick do not; Next by mouse, by tap and by the
  arrow key changes the slide and `data-device` does not change; a click on Next then Space fires the game's action
  once (review focus 5); the pad unplugged for 1 s; play, menu, a settings screen with a slider, the splash and a
  waiting remap each show their hints; a remap of Jump onto J shows "J" in the strip, and onto ← shows the swap on
  both hints; each pad picture in the test game's actions is an `svg` with its name; Spanish after a language
  change; the eight-action Spanish page at 320 px wide (review focus 2: a copy of the game whose controls file has
  eight actions); Tab order and the focus ring; the Controls screen's caps and `data-device` agree after each input.
- [ ] Measure criteria 2, 3 and 4 from bounding boxes at the three sizes, in the journeys, not by eye.
- [ ] Add one row per journey to `docs/superpowers/features.md`; `tests/feature-map.test.ts` passes.
- [ ] Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, the line budget, and `pnpm test:browser` for
  `controls-banner`, `top-bar`, `inputs`, `menus`, `settings`, `access` on computer and small phone (tablet runs in
  CI: this container has no WebKit). Say so in the body.
- [ ] `verify`: drive a local copy with the page file by hand through each criterion; shoot the screens page
  (`visual-check`): each slide in play and on the menu at the three sizes, English and Spanish.
- [ ] Open the draft pull request with the criteria ticked against their tests, `## Reaches`, the patterns, what was
  not run ("real iPad and real gamepad: assumed to pass, not tested"), and the preview link. Delete the live-state
  file, then ask for the one review.

## Four slides (D2): not chosen, kept as a record

The owner picked three slides, so nothing below is built.

`Slide` becomes `'touch' | 'pad' | 'keys' | 'mouse'`, `slideOf` is the device itself, and `deviceDesk` splits into
`deviceKeys` "Keyboard" (Teclado) and `deviceMouse` "Mouse or trackpad" (Ratón o trackpad). The Keyboard column
loses the mouse words; the Mouse column shows each row's mouse word (a row with none is left out; with no row at
all, the words "This game does not use the mouse" / "Este juego no usa el ratón"), and on a menu "Click a button" /
"Haz clic en un botón". One rule is added to Task 5 and gets its journey: the strip does not move by itself between
Keyboard and Mouse (a click while on Keyboard stays on Keyboard), only from Touch or Gamepad to whichever was used.

## Self-review

- Coverage: brief criteria 1 to 9 map to criteria 1, 5, 6, 9, 10, 11, 12, 1 and 16 here; the brief's small-phone
  constraint is criteria 4 and 18; the owner's three asks are criteria 5 and 6 (current device, live), 9 (current
  screen) and 11 (pictures).
- Types: `Device`, `Slide`, `Place`, `Hint`, `HintInput`, `ControlRow.padInput`, `watchDevice`, `placeOf`,
  `hintsFor`, `keyInput`, `layoutOf`, `padPicture` are each defined once and used under the same name.
- Known guesses the auditor should test: that a slide's own sideways scroll inside a snap scroller is good enough on
  iPad Safari (the fallback is to wrap to two lines and make the narrow height 132 px, a one-number change here and
  in CB-3); and that folding `usingPad` and `usingMouse` into the device store changes no journey (Task 2 runs them
  before anything else is built).
