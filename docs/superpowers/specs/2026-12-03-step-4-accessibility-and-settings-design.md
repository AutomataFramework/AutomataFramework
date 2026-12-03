# Roadmap step 4: accessibility and settings, with its example

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to carry out the plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking. Where superpowers and the repo's rules differ, the rules win.

This spec is a doc (lane 1) and merges on green once its plan audit passes. The build is four units, one pull
request each, in three repos (table under "Units"). Staged because the approach is not obvious, the units wait on
each other and one owner decision is open (D1). Spec and plan: this plan session (Fable 5.2, medium). Plan audit:
Opus 5.5, medium, a fresh thread. Builders and fixes: Opus 5.5, medium. The one review of each lane 2 unit: Fable
5.2, medium. The owner's 2026-12-01 17:21 UTC rule covers the merges.

Sources: `docs/superpowers/queue.md` rows 4, 4-t1, 4-t2, SPL-k and SPL-m; the owner's card answers of 2026-12-02 on
the old template's parts 5, 6, 9, 11, 12, 14, 21, 22 and 23 (project memory `old-template-ports`; nothing is copied
from the template, only what it did); the layout picker mockup the owner chose
(https://claude.ai/artifact/Xbe16ErZ2Hwwg9pRSpkGm3, the right-hand option); `2026-12-02-back-on-track-design.md`
(what a step is, and step 4's patterns); `owner-rules.md`; `REVIEW.md`. Read at `main` d40c27d, 2026-12-03T02:14Z.
Graphify's index is at the same commit.

**Goal:** a player can set the game up for their own hands and eyes: pick a ready-made control layout, give an
action up to three keys, bind a stick push, place and fade the on-screen buttons, go back with the browser's own
Back, choose a colour-blind palette and a dyslexia-friendly font. A game's splash can hold for a set time. One
example shows all of it.

**Architecture:** everything is data the game's files switch on, read by small parts of the shell with one job
each. Controls: layouts are rows in the game's controls file (Type Object) that become bindings (Command); pure
functions in `remap` change bindings; a draft (Memento) holds the touch layout until Save. Look: a palette is a
table of colour tokens laid over the theme (Decorator), a font switch is one class on the shell's root. Start: the
flow file gives a splash a time before it may be skipped (State). One new call in core, `takePress`, lets a press
made a little early still count.

**Tech stack:** Svelte 5, Nano Stores, Paraglide words (English and Spanish), anime.js for every move, Zod 4. One
new dev dependency for the test game and one dependency for the example: `@fontsource/opendyslexic` 5.3.0 (OFL-1.1,
read from npm 2026-12-03), under the owner's yes to part 23 ("open licence").

## Product decisions

- **D1, room in the shell (asked as a card 2026-12-03, recommendation used until answered).** Step 4 adds about 475
  lines to the `screens` part (58 free of 2150) and the `input` part (83 free of 500). Recommended, and planned
  here: split `screens` into three parts, each a run of neighbours with its own budget, and raise `input` to 600
  (table under "The shell's parts"). The other answers: raise `screens` to 2500 and `input` to 600 with no split
  (then task S4-1.1 only changes the two numbers), or trim step 4 (then the layout picker and the touch layout
  editor, criteria 8 to 11 and 15, leave this spec for a later step). S4-1 waits for the answer; S4-2 does not.
- Settled by the owner's cards (2026-12-02), not reopened: reset one action, a status line, three keys per action,
  no search or groups (5); a firm stick push binds, drift never (6); sections follow the device (9); a layout picker
  with Normal, Arrow keys and Easier, where Easier is tap to run and a jump pressed 0.2 s early (11); touch controls
  fade to 30% after 2 s, an opacity slider, hold or tap, a layout editor on a grid with Save, Cancel and Reset (12);
  the Back gesture (14); the timed splash, 2 s then skippable, moving on at 4 s (21); three colour-blind palettes on
  screens and the HUD, no full-game filter (22); a dyslexia-friendly font switch, also set by Help seeing (23).

## Outcome

On the Controls screen a player flips between "Normal", "Arrow keys" and "Easier", sees the keys each one gives and
presses "Use this layout". Under "Change one control" each action shows its keys, with room for three, and a line
of plain words says what just happened. On a phone the on-screen buttons go faint when left alone and come back at
a touch; the player can drag them on a grid and Save or Cancel. The browser's Back closes the screen on top. In
Settings, Colours offers three palettes for eyes that mix colours up, and a switch gives letters made for dyslexia.
The example opens on a splash that holds for two seconds and moves on by itself at four.

## Acceptance criteria (the stop condition; each is a test, a measured number, or a picture the reviewer reads)

Unit S4-1, Framework, controls:

1. **Three keys per action.** On the Controls screen a button action shows one key cap per key it has and, while it
   has fewer than three, an "Add a key" cap. Pressing a cap then a key puts the key in that place; "Add a key" then a
   key adds it. Each key does the action in play. A stick keeps its four places with one key each.
2. **Nothing is left without a key, and no key does two things.** Putting a key in a place another action holds
   swaps the two, as today. Adding a key another action holds moves it over when that action has another key, and
   is refused when it is that action's only key. After any run of binds, resets and layouts, every action that
   has a key in the layout in use still has at least one, and no key belongs to two actions (a unit test with 500
   generated runs from a fixed seed, no new library; its controls file has one action with no keys at all, which a
   valid file may have, and that action is never given one by a reset).
3. **Reset one action.** Each row has "Put {action} back": its keys, pad button, click and hold-or-tap go back to
   how the layout in use has them. An action that held one of those takes its own back, and so on until none moves.
   "Put the controls back" still resets every row, to the layout in use. There is one source for "how the layout
   in use came": `settings.defaultBindings()`, which from now on gives the layout in use's bindings. The row
   reset, `putControlsBack` (`access/access.ts`) and the stick give-back in `bindKey` (its `defaults`, passed by
   `remap/capture.ts`) all read it, so under "Arrow keys" a stick's place goes home to the layout's key.
4. **A status line.** Under the rows one line (`aria-live="polite"`) says what the last change did, in the words
   under "Words": the new key, a swap, a refusal and why, a reset, "Left as it was". It is empty when the screen
   opens.
5. **Reserved keys.** While an action waits: Escape leaves it as it was and does not close the screen; Tab is
   refused, the line says why and the action still waits; on a pad, Start is refused the same way and B leaves it as
   it was. No key, button or click can put an action on Escape, Tab or Start.
6. **A firm stick push binds; drift never does.** While a button action waits, a stick pushed to 0.6 or more, after
   it has rested under 0.25 since the wait began, binds that way of the stick (`axis:N:+` or `axis:N:-`), and the
   cap reads it in words ("Left stick up"). A stick held at 0.3 for 3 seconds binds nothing, and so does a stick
   already past 0.6 when the wait began until it has come back to rest. In play the push does the action. While
   an action waits, stick pushes go only to the wait: they do not move the focus (today the screens' pad reader
   turns a push past 0.5 into a d-pad step), so the focus is still on the waiting row after the push.
7. **Sections follow the device.** Any screen item may carry `when`: `has-pad` (the page sees a pad now),
   `has-touch` (the screen takes fingers) or `has-keys` (the main pointer is not a finger, or a key has been
   pressed). The three join each item type's own `when` values (`has-save`, `can-buzz`, `sharp-screen` and the
   rest); an item takes one value. An item whose `when` is false is not drawn and not reachable. The `controls`
   list draws nothing with neither keys nor a pad. A browser shows a page a pad only once a button on it is
   pressed, so: `has-pad` turns true within 1 second of the pad's first press and false within 1 second of the
   pad going, with no reload, and the focus, if it was on a part that went away, is on the screen's first part
   (the rule `navigate.ts` already has). The journey uses the fixture's `padStandIn` and `unplug`. Measured: small
   phone, no pad, sees no key caps and no pad section; computer sees no touch section.
8. **The layout picker.** A controls file may list `layouts`. Where it does, a screen's `layouts` list shows: the
   layout's name between Previous and Next buttons (44 px or more each way), one dot per layout with the shown one
   filled, one line that says what it is for, a preview (one row per action: its key caps and its name; pad names
   after a pad was used; no caps on a device with neither) and "Use this layout". The layout in use says "In use"
   and its button is not pressable. Left and right arrow keys flip it while the focus is on Previous or Next. A
   layout that differs from the first only in its keys is left out where there are no keys. With no `layouts` in
   the file the list draws nothing.
9. **Using a layout.** "Use this layout" gives player 1 the layout's keys, pad buttons, clicks, tap list and early
   times; the status line says so; it holds across a reload. A remap after that stays until the next "Use this
   layout" or reset.
10. **Easier.** With a layout whose `tap` lists Run, one press of Run turns it on and the next turns it off. With a
    layout whose `early` gives Jump 0.2, a jump pressed up to 0.2 s (12 ticks) before the game can take it happens
    on the first tick it can; at 13 ticks it does not; one press gives one jump. A replay of the same inputs gives
    the same state, tick for tick, whatever the settings of the machine that replays it.
11. **`takePress(action, player?)`** is the call a game uses for criterion 10: true once per press, on the tick it
    is asked, when the press went down this tick or within the action's early time and no earlier call took it.
    `wasPressed` is unchanged. Its counts live in the context, not the state: `reset()` and a load clear them, so
    a press made before a load never counts after it. A stored `early` is checked when settings are read (whole
    ticks, 0 to 30; `isBindings` in `settings.ts`). Documented in core's README with a jump as the example.
12. **On-screen buttons fade.** In play, 2 seconds after the last touch on the screen the on-screen controls go to
    30% (or stay at their own strength when that is lower); a touch anywhere brings them back at once. With Less
    motion the change has no glide. They never fade while the layout is being edited. Seen twice, 0.5 s and 3.5 s
    after a touch.
13. **How much the buttons show.** A slider (`touchOpacity`, 30% to 100%, starts at 100%) sets their strength in
    play, kept across a reload.
14. **Hold or tap, per button.** In the layout editor, a picked button whose action can be tapped shows the "Tap
    instead of hold" switch for that button alone. The Controls screen's one switch still sets them all.
15. **The layout editor.** While "Move the on-screen buttons" is open: a grid shows over the picture; a dragged
    button, and the arrow steps, land on the grid (every 4% of the picture); nothing is kept until Save. The `touch`
    list draws Save (keeps it and leaves), Cancel (drops it and leaves) and "Put them back" (the draft goes back to
    how the game came, still unsaved). Escape, the pad's B and the Back gesture are Cancel. The game's screen file
    needs no button of its own for these.
16. **Back is Back.** After the player's first tap, click or key, the browser's Back button (and a phone's Back
    gesture) does what Escape does on a screen: closes a dialog, leaves a waiting action as it was, goes back one
    screen; in play it opens the pause screen. On the first screen it leaves the page as it would without the
    shell. It never needs two presses for one step. Inside a frame (the site's example frames) and with
    `"backGesture": false` in the page file the shell leaves Back alone. The rule the unit test follows: the page
    holds one history entry per step above the first screen (a screen, a dialog, a waiting action, play); a step
    forward adds one after the first gesture; the shell's own way back (Escape, a Back button, B) calls
    `history.back()` and skips the `popstate` it causes, so the entries and the steps always match.

Unit S4-2, Framework, look and start:

17. **A timed splash.** A flow state may carry `skipAfter` (ms) beside `after`. Until `skipAfter` a key, tap, click
    or pad button does not skip, and the splash's "skip" words and the controls strip's Skip hint are not shown;
    from then on they are, and work; at `after` it moves on by itself. A flow whose `skipAfter` is not less than
    its `after`, or that has `skipAfter` without `after`, is a problem the flow check names. With no `skipAfter`
    a splash is as it is today.
18. **Enter works after the splash moves on by itself (SPL-k).** When a screen opens because the time ran out, and
    the device in use is not a touch screen, the screen's first part has the focus (`focusScreen` takes the first
    button, which on the menu is its main button, as the queue row asks): the journey waits out the
    splash, presses Enter and reaches play. On the small phone nothing shows a focus ring after the time runs out.
19. **Three palettes.** A setting `palette` (0 Normal, 1 "Red is hard to see", 2 "Green is hard to see", 3 "Blue is
    hard to see") lays that palette's colours over the theme's on every screen and the HUD. The shell has its own
    values for its `focus` and `player` colours; a theme file may give its own per palette for any colour key. The
    game's picture is not filtered or changed. The player colours are drawn nowhere today, so this unit draws
    them: `cssVars` gives `--player-1`, `--player-2` and so on, a player's mark on the HUD (`hud/Mark.svelte`) is
    filled with that player's colour, and a HUD bar that belongs to a player is filled with it too. The mark keeps
    its shape and its words, so players still never differ by colour alone. A journey shoots the two-player HUD
    and the menu's focus ring under Normal and under one other palette, and reads the mark's fill from the page.
20. **Palettes are measured.** For each palette, at each contrast level, in a unit test: words on the page, words on
    a button and words on the main button are 4.5 to 1 or more; the focus ring on the page is 3 to 1 or more; and the
    two player colours, seen through that palette's own colour-blindness (the Machado 2009 matrices at full
    strength, written in the test), differ by 3 to 1 or more in brightness or by 40 or more in CIE76. More contrast
    at its top level keeps its own black, white and yellow under every palette. The contrast levels' colours live
    only in `screens/styles/levels.css`: the test reads the `contrast-1` and `contrast-2` blocks from that file and
    lays them over the palette's colours as the page does, and fails if it finds no such block, so it measures
    what each level shows and cannot pass on level 0 alone.
21. **A screen for it.** A `palettes` list draws the four as one-of-four choices, each with its two player colours
    as swatches and its name; the choice shows at once and holds across a reload.
22. **Dyslexia-friendly letters.** A switch (`readableFont`) puts every word of the shell (titles, buttons, HUD,
    captions, the strip) in the theme's `fonts.readable`, which starts as OpenDyslexic with the plain font behind
    it. "Help seeing" turns it on and its line says so. Measured at each text size, in English and Spanish, on the
    three sizes: no button's words are cut off and no two parts overlap. The font's file is asked for only once the
    switch is on (the journey counts requests). A player never sees a switch that does nothing: the shell ships
    no font, so the switch is drawn, and Help seeing sets it and says so in its line, only when the page has a
    font face of the readable font's family (looked for among `document.fonts`' faces by family name, loaded or
    not; a pure function with unit cases). In a game without the font there is no switch and Help seeing's line
    is today's (a journey step on a copy of the test game without the font).
23. **WebKit runs the moves (SPL-m).** The `phone-webkit` profile runs `moves.spec.ts` as well as `look.spec.ts`,
    and `easeOf('cubic-bezier(,1,1,1)')` gives an even pace, as it does for any part that is not a number.

Both Framework units:

24. **The quality bar.** Keyboard alone reaches and works every new part, the focus ring shows only for keyboard
    focus, every new word is in English and Spanish and follows a language change at once, and each of 1 to 23 that
    a person can see has a journey on the device matrix with a row in `docs/superpowers/features.md`. Lint,
    typecheck, the unit tests and the line budgets pass. Every move is on anime.js; none is a CSS transition.

Unit S4-3, Examples:

25. `examples/core/settings-for-everyone` is a small game on the framework's own stack (the player is a Koota
    entity, its counts are in the store) with Move, Jump and Run, whose files switch on: a splash with
    `skipAfter: 2000` and `after: 4000`; a Controls screen with the layout picker (Normal, Arrow keys, Easier),
    "Change one control", and "Move the on-screen buttons"; Settings with the palettes, the letters switch, the
    slider for the on-screen buttons, and sections that follow the device. Jump uses `takePress`. Its README says
    what it shows, how it was made and its patterns, in the form of step 3's. Harness cases, each a row in the
    Examples feature map, show on the three sizes: the splash holds then moves on; a layout is used and its keys
    work; a second key is added; a palette and the letters switch change the menu, seen 0.5 s and 3.5 s apart; the
    on-screen buttons fade. The controls strip cases cover it. The pull request has its playable preview link.

Unit S4-4, Site:

26. The examples list has a row for it under the mockup's "Menus and screens" group, shown as step 3's row is (in
    preview builds only until the core batch goes live), with a test that the row is there and its frame loads.

## Boundaries

- Not built: search or groups on the Controls screen (owner, part 5); more than one pad button or click per
  action; three keys for a stick's places; removing one key (the row's reset does it); layouts for player 2 (the
  Controls screen shows player 1, as today); a palette for the game's own picture (owner: no full-game filter; a
  game reads nothing new); the shell shipping a font file (it ships none today: a game brings its fonts); pad
  pictures on key caps; a confirm before Cancel in the layout editor; the forgiving jump of step 13a (it will use
  `takePress`); rows 3-s, PG-f and 14-t2.
- Not changed: `wasPressed`, `isDown`, `stick`; saves; the three presets other than Help seeing's one new part.
- The shell's shared test game keeps its quick splash and its Controls screen's order. New journeys that need a
  layout list, a timed splash or a palette screen make their own copy with `ownCopy`. The one shared file that
  changes is `move-controls.json` (its own Done button goes, criterion 15): the pull request names each journey
  that pressed it.
- Budget: S4-1 about 6 hours of builder time, S4-2 about 4, S4-3 about 2, S4-4 under 1. Overrun is twice that.

## Units

| Unit | Repo, lane | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|
| S4-1 | Framework, lane 2 (`packages/core/`, `packages/shell/`) | this spec merged; D1 answered | the files under "Files, S4-1" | controls: criteria 1 to 16 | 1 to 16, 24 |
| S4-2 | Framework, lane 2 (`packages/shell/`) | this spec merged | the files under "Files, S4-2" | look and start: criteria 17 to 23 | 17 to 24 |
| S4-3 | Examples, lane 2 (root `package.json`) | S4-1 and S4-2 merged and their `preview` packages on npm | `examples/core/settings-for-everyone/`, its harness cases and feature-map rows, the `@automataframework/*` versions | the example | 25 |
| S4-4 | Site, lane 2 (`src/`) | S4-3 merged and on the Examples preview Worker | the examples list's row and its test | the row | 26 |

S4-1 and S4-2 run side by side. Both add a few lines to `settings.ts`, `formats.ts`, `List.svelte`, `Shell.svelte`
and the two message files; the second to merge takes `main` in (a clean merge keeps its review; hand edits get the
same reviewer on the merge only). S4-3 and S4-4 are small and their approach is plain: each builder writes its own
short plan in its pull request body from the criteria above, following step 3's example (`move-with-anything`) and
its Site row, with its repo's `this-repo` and `verify` skills. The rest of this document plans S4-1 and S4-2.

## The shell's parts (D1 as recommended; `packages/shell/tests/parts.ts`, counted at d40c27d)

| Part | Features, in layer order | Lines today | After step 4, about | Budget |
|---|---|---|---|---|
| `input` | remap, device | 417 | 565 | 600 (was 500) |
| `pieces` (new name) | parts, loading, saves-screen, error, host, hud, frame-counter, startup, controls-banner | 1140 | 1165 | 1200 |
| `controls` (new) | touch-controls, controls-screen (new feature) | 200 | 550 | 600 |
| `screens` | screens | 752 | 790 | 850 |

The three replace today's `screens` part (2092 of 2150). The layer list in `tests/architecture.test.ts` moves
`touch-controls` from before `frame-counter` to after `controls-banner`, and adds `controls-screen` after it:
`frame-counter`, `startup` and `controls-banner` import nothing from `touch-controls` (searched at d40c27d), and
`controls-screen` reads `controls-banner/hints.ts`, so the new order still only looks down. Other parts keep their
budgets: `base` 696 to about 760 of 800, `look` 483 to about 540 of 550, `page` 483 to about 530 of 550, `access`
358 to about 365 of 450, `flow` 635 to about 665 of 750, `start` 769 to about 810 of 850; core 2410 to about 2500
of 3500. A part that would still pass its budget is a new card naming the part, never a quiet move of lines.

## Reaches (Graphify at d40c27d, the commit read)

- `start/start.ts` `begin()` is the only caller of `createSettings`, `createCapture`, `createTouchState`,
  `createFlow`, `createNavigator`, `makeHost` and `watchDevice`; it gains the back handler, the available-devices
  store, the layouts and the touch draft. Its only caller is `startGame`.
- `remap/remap.ts`: tested by `tests/features/remap/remap.test.ts`; `setTap` is also read by `access/presets.ts`.
  `bindKey`, `bindPad` and `bindMouse` are called from `remap/capture.ts`.
- `settings.defaultBindings()` ("how the controls came") has two readers: `access/access.ts` line 124
  (`putControlsBack`) and `remap/capture.ts` line 33 (the `defaults` given to `bindKey`). Both follow the layout in
  use once it does (criterion 3); `resetAction` is its third reader.
- `remap/pad.ts` `poll` turns the left stick past 0.5 into d-pad steps (`b12` to `b15`) for the screens; criterion
  6 holds those back while an action waits.
- `theme/css.ts` `cssVars`, `hud/Mark.svelte` and `hud/Hud.svelte`: the player colours are drawn for the first time
  (criterion 19). `screens/styles/levels.css` is read by criterion 20's test.
- Core `readInputs` (`input/read.ts`): callers are the shell's `play/session.ts` `createSession`, the 2d package's
  `run/controls.ts` `readControls`, and core's held-key, held-pad and mouse tests. `defaultBindings`: callers are
  2d `run/run.ts` `start()`, the shell's `begin()` and core's held-key and held-pad tests. `PlayerInput`
  (`context/context.ts`) gains one optional key; `game/game.ts` `setInputs` gains the count behind `takePress`.
- Readers of the controls file's schema besides core: `packages/tools` (its checks and `tests/lib/tools.ts`) and
  the starter template's `config/controls.json`; `layouts` is optional, so both stay valid, and the tools' schema
  test gets one case with layouts.
- `settings.ts` `levelStyle` has no indexed caller; it is used in `screens/Shell.svelte` (read by hand).
- `host/host.ts` `ControlRow` gains `keys: string[]`; its readers are `screens/List.svelte` (moved, below) and
  `controls-banner/hints.ts`, which keeps reading the first key.
- `tests/parts.ts` is read by `tests/architecture.test.ts` and `scripts/check-line-budgets.ts` (`REVIEW.md`: a
  changed table lists every reader).
- Journeys reached: `inputs`, `settings`, `access`, `presets`, `menus`, `page`, `controls-banner`, `look`, `moves`,
  `motion`, `shell`. Screens reached: Controls, Move the on-screen buttons, Settings, Access, the splash, play.
- `playwright.config.ts` line 43 (the `phone-webkit` profile) and `theme/moves.ts` `easeOf` (SPL-m).

## Global constraints

- Owner rules: full words in names; a `2D` or `3D` ending only for a thing with both forms (none here); config in
  `config/`, content in `content/`, `screens/` only for screens; examples use Koota and the store; every pull
  request carries its playable preview link; mobile first: each new part is built and shot on the small phone
  first; plain words a drunk grandma could use.
- No new runtime dependency in the shell or core. `@fontsource/opendyslexic` 5.3.0 is a dev dependency of the shell
  (for the test game) and a dependency of the Examples repo.
- Patterns, named in each pull request and in the example's README:
  - **Game** (gameprogrammingpatterns.com): **Command** (an action is a command; a layout or a remap changes which
    inputs give it, never the game); **Type Object** (a layout is a row of data, not a class); **State** (the flow,
    with a timed state); **Update Method** and **Game Loop** (`takePress` is read once a tick from recorded inputs);
    **Observer** (stores the screens listen to); **Event Queue** in its small form (the status line and the back
    handler send flow events, they call no screen).
  - **Architecture:** **event-driven** (flow events), **data-driven** (every feature is switched on by a file) and
    **layered** (the shell's parts; core knows nothing of screens).
  - **Design:** **Decorator** (a palette over a theme; presets over settings), **Strategy** (the table of preset
    parts gains one), **Memento** (the touch layout's draft: Save keeps, Cancel restores), **Chain of
    Responsibility** (Back: dialog, waiting action, screen, pause, browser), **Adapter** (each device into the
    same actions), **Facade** (`Host`).
- Pure logic lives in `.ts` files with unit tests; Svelte files draw. One job per file.
- A change does not edit its own check: a changed or deleted journey step is named, with why, in the pull request.

## Files, S4-1 (line counts are estimates of what is added)

| File | Change | Lines |
|---|---|---|
| `packages/shell/tests/parts.ts`, `tests/architecture.test.ts` | the parts and the layer order above | 15 |
| `packages/core/src/features/input/controls.ts` | `layouts` in the schema (`id`, `label`, `says`, `keys`, `pad`, `mouse`, `tap`, `early`), its checks, `layoutBindings(controls, id)`; `Bindings.early` | 45 |
| `packages/core/src/features/input/read.ts` | each player's `early` times (in ticks) on `PlayerInput` when the bindings have any | 10 |
| `packages/core/src/features/context/context.ts`, `game/game.ts`, `index.ts` | `PlayerInput.early`; ticks since each press and whether it was taken; `takePress` | 30 |
| `packages/shell/src/features/remap/remap.ts` | a place for `bindKey`; `addKey`; `resetAction`; `padName` for stick ways; what each change reports for the status line | 95 |
| `packages/shell/src/features/remap/capture.ts`, `pad.ts` | a place or "add" per wait; Tab and Start refused in words; the firm push with its rest rule; no d-pad steps from a stick while an action waits; `defaults` from the layout in use | 45 |
| `packages/shell/src/features/access/access.ts` (part `access`, 358 of 450) | `putControlsBack` reads the layout in use through `settings.defaultBindings()`; no line of its own may need to change, and its unit test gains the non-first-layout case | 3 |
| `packages/shell/src/features/device/device.ts` | `available`: a store of `{ pad, touch, keys }` | 15 |
| `packages/shell/src/features/controls-screen/layouts.ts` (new) | which layouts show, the preview rows, using one | 60 |
| `packages/shell/src/features/controls-screen/Layouts.svelte` (new) | the picker | 90 |
| `packages/shell/src/features/controls-screen/ControlRows.svelte` (new) | the `controls` rows moved out of `screens/List.svelte` (32 lines today), with the caps, the row reset and the status line | 110 |
| `packages/shell/src/features/touch-controls/state.ts`, `layout.ts`, `TouchControls.svelte`, new `fade.ts` | the draft with Save, Cancel and reset; the grid and its snap; the fade; the strength | 100 |
| `packages/shell/src/features/screens/List.svelte`, `Screen.svelte`, `Shell.svelte` | `when` for every item; the `layouts` source; Save, Cancel and the per-button switch in the `touch` list; less the moved rows | 40 |
| `packages/shell/src/features/page/back.ts` (new) | the Back handler | 45 |
| `packages/shell/src/features/settings/settings.ts`, `formats/formats.ts` | settings `layout`, `touchOpacity`; `defaultBindings()` gives the layout in use's bindings; `isBindings` checks `early`; `when` values; list source `layouts`; page key `backGesture` | 50 |
| `packages/shell/src/features/host/host.ts`, `start/host.ts`, `start/start.ts` | rows with `keys`; the new calls and stores | 45 |
| `packages/shell/messages/en.json`, `es.json` | the words below | data |

## Files, S4-2

| File | Change | Lines |
|---|---|---|
| `packages/shell/src/features/formats/formats.ts` | flow `skipAfter`; theme `palettes` and `fonts.readable`; list source `palettes` | 20 |
| `packages/shell/src/features/flow/flow.ts`, `navigate/navigate.ts` | `skipAfter` in `flowProblems`; `skip` held until then; a store "can skip"; focus after a timeout (criterion 18) | 30 |
| `packages/shell/src/features/screens/Screen.svelte`, `controls-banner/hints.ts` | skip words and the Skip hint follow "can skip" | 15 |
| `packages/shell/src/features/theme/palettes.ts` (new), `default.ts`, `css.ts` | the shell's palette table; `lookOf(theme, palette)`; `--player-N`; `fonts.readable` and `--f-readable`; "has the readable font" | 60 |
| `packages/shell/src/features/hud/Mark.svelte`, `Hud.svelte` (part `pieces`) | a player's mark and a player's bar filled with that player's colour | 12 |
| `packages/shell/src/features/screens/styles/levels.css` | read by criterion 20's test (its two contrast blocks); gains the `readable` class | 4 |
| `packages/shell/src/features/theme/moves.ts` | `easeOf`: an empty part is not a number | 2 |
| `packages/shell/src/features/settings/settings.ts` | settings `palette`, `readableFont`; the root class `readable` | 20 |
| `packages/shell/src/features/screens/List.svelte`, `Shell.svelte` | the `palettes` list; the look recomputed when the palette changes | 30 |
| `packages/shell/src/features/access/presets.ts`, `screens/List.svelte` | Help seeing gains the `readableFont` part, used only when the page has the font; its line's two forms | 8 |
| `packages/shell/package.json`, `tests/fixtures/test-game/src/main.ts` | the font, imported by the test game as its other fonts are | 3 |
| `playwright.config.ts` | `phone-webkit` also matches `moves.spec.ts` | 1 |
| `packages/shell/messages/en.json`, `es.json` | the words below | data |

## Words (the builder keeps the message files' own spelling and adds any small word in the same plain style)

| Use | English | Spanish |
|---|---|---|
| The first layout's name, when the file gives none | Normal | Normal |
| Picker button | Use this layout | Usar estos controles |
| The layout in use | In use | En uso |
| Picker arrows (read aloud) | Previous layout, Next layout | Controles anteriores, Controles siguientes |
| A layout was used | Now using {layout}. | Ahora usas {layout}. |
| The extra cap | Add a key | Añadir una tecla |
| Row reset | Put {action} back | Dejar {action} como estaba |
| A new input | {action} is now on {input}. | {action} ahora va con {input}. |
| A swap | {action} and {other} swapped. | {action} y {other} se han cambiado. |
| Nothing changed | Left as it was. | Se queda como estaba. |
| Tab refused | Tab can't be used: it moves between buttons. Press another key. | Tab no se puede usar: sirve para moverse entre los botones. Pulsa otra tecla. |
| Start refused | Start can't be used: it pauses the game. Press another button. | Start no se puede usar: pone el juego en pausa. Pulsa otro botón. |
| An only key | {other} needs {input}. Give {other} another key first. | {other} necesita {input}. Dale antes otra tecla a {other}. |
| One row reset | {action} is back to how it came. | {action} vuelve a estar como al principio. |
| All reset | All the controls are back to how they came. | Todos los controles vuelven a estar como al principio. |
| Stick ways | Left stick up, down, left, right; Right stick up, down, left, right | Palanca izquierda arriba, abajo, izquierda, derecha; Palanca derecha arriba, abajo, izquierda, derecha |
| Strength slider | How much the buttons show | Cuánto se ven los botones |
| Editor buttons | Save, Cancel | Guardar, Cancelar |
| Palettes heading | Colours | Colores |
| Palettes | Normal; Red is hard to see; Green is hard to see; Blue is hard to see | Normal; Me cuesta ver el rojo; Me cuesta ver el verde; Me cuesta ver el azul |
| Font switch | Dyslexia-friendly letters | Letras para la dislexia |
| Help seeing's line | today's line, plus "and letters that are easier to read" | la de hoy, más "y letras más fáciles de leer" |

## Review focus

- Criterion 2's rule holds for every path into the bindings: a place, an add, a row reset, a layout, a preset.
- Replays: `takePress` reads only what is in the recorded inputs (criterion 10's last sentence).
- Back (criterion 16): one press is one step, on Chromium and WebKit; nothing is pushed before the first gesture
  or inside a frame; a page left and come back to is not stuck.
- Focus: a part that goes away (criterion 7) or a screen opened by a timeout (18) never leaves the keyboard lost.
- The parts table and the layer list agree, and no line sits in a part it does not belong to.
- Palettes: the numbers in criterion 20 come from the test, not from the eye.
- Every changed or removed journey step is named in the pull request.

## Plan, S4-1 (test first; each task ends with its checks run through `check.mjs` and a commit with `Checked:`)

- [ ] **S4-1.1 Parts.** Change `parts.ts` and the layer list as D1 was answered. No source moves yet. Check:
  `bun test packages/shell/tests/architecture.test.ts` and `bun scripts/check-line-budgets.ts` pass.
- [ ] **S4-1.2 The outer journeys, failing.** New `tests/journeys/layouts.spec.ts` (criteria 8 to 10),
  `remap-extras.spec.ts` (1 to 6), `device-sections.spec.ts` (7), `touch-editor.spec.ts` (12 to 15) and
  `back.spec.ts` (16), each on its own copy of the test game where it needs new files, each with its feature-map
  row. Confirm each fails because the part is not there.
- [ ] **S4-1.3 Core: layouts and `takePress`.** Unit tests first in core's `tests/features/input/` and
  `tests/features/game/`: the schema takes and refuses layouts (an unknown action, a `tap` on a stick, an `early`
  over 0.5 s); `layoutBindings`; `takePress` at 0, 12 and 13 ticks, once per press, per player; a replay test that
  records inputs with an early time and replays them with none set on the reader. Then the code. Add the README
  lines.
- [ ] **S4-1.4 Remap.** Unit tests first in `tests/features/remap/`: a place, an add, the only-key refusal, the
  row reset with its give-backs, stick-way names, and the generated-runs test of criterion 2 (with its no-key
  action). Under a layout that is not the first: a stick's place goes home to the layout's key, the row reset and
  `putControlsBack` give the layout's bindings. Then `remap.ts`, `capture.ts` and `pad.ts` (the rest rule is a
  small pure function with its own tests: 0.3 held, 0.6 from rest, 0.6 from the start; and a `poll` case: with an
  action waiting, a push past 0.5 gives no d-pad step). `remap-extras.spec.ts` checks the focused row after the
  push.
- [ ] **S4-1.5 The Controls rows.** Move the `controls` branch of `List.svelte` to `ControlRows.svelte` unchanged
  (the existing `inputs` journeys pass before anything is added), then add the caps, "Add a key", the row reset
  and the status line.
- [ ] **S4-1.6 Device sections.** `available` in `device.ts` with unit tests (a pad's first press, a pad gone, a
  key on a tablet), `when` in the formats with schema tests, then `Screen.svelte` and the focus rule.
- [ ] **S4-1.7 The layout picker.** `layouts.ts` with unit tests (which show per device, preview rows, the bindings
  a layout gives, "In use"), then `Layouts.svelte`, the `layouts` list source and the `layout` setting.
- [ ] **S4-1.8 On-screen buttons.** Unit tests first for the draft (Save keeps, Cancel restores, reset, snap to
  the grid) and for the fade's timing with an injected clock; then `state.ts`, `fade.ts`, the grid, the slider and
  the per-button switch. Remove the Done button from the test game's `move-controls.json` and name the journeys
  that used it.
- [ ] **S4-1.9 Back.** `page/back.ts` with unit tests on a stand-in `history` (pushed only after a gesture, one
  step per press, off in a frame, off by the page key), then wire it in `begin()`.
- [ ] **S4-1.10 Finish.** All journeys of S4-1.2 pass on the device matrix; `verify` drives Controls and the editor
  on the small phone first; shots 0.5 s and 3.5 s apart for criterion 12; lint, typecheck, unit tests, budgets;
  the pull request body (Lane, Acceptance criteria, Reaches, patterns, changed journey steps); the review.

## Plan, S4-2

- [ ] **S4-2.1 The outer journeys, failing.** New `tests/journeys/splash.spec.ts` (criteria 17 and 18, on a copy of
  the test game with `skipAfter: 2000` and `after: 4000`, using Playwright's clock so the wait is not slept),
  `palettes.spec.ts` (19, 21) and `letters.spec.ts` (22), with their feature-map rows.
- [ ] **S4-2.2 SPL-m.** A unit test for `easeOf` with an empty part, the fix, and the profile's second file. A
  case of `moves.spec.ts` that fails in WebKit is fixed here when its cause is in a file this unit owns, else it
  is reported with its evidence and the profile change still lands with that case named.
- [ ] **S4-2.3 The timed splash.** Unit tests for `flowProblems` and for the navigator with an injected clock
  (skip held, then taken; moving on at `after`; "can skip" turning true), then the code and the two readers.
- [ ] **S4-2.4 Focus after a timeout.** A navigator unit test, then the fix; the journey of criterion 18.
- [ ] **S4-2.5 Palettes.** The measured test of criterion 20 first (it reads the contrast blocks from
  `levels.css` and fails with no table), then `palettes.ts`, `lookOf`, `--player-N`, the mark's and the bar's
  fill, the setting, the `palettes` list and the theme schema; the HUD shot under two palettes.
- [ ] **S4-2.6 Letters.** Unit cases for "has the readable font" first, then the setting, `fonts.readable`, the
  class, the preset's part (its unit tests in `tests/features/access/`, with and without the font), the font in
  the test game, the measured journey of criterion 22 and its step on a copy without the font.
- [ ] **S4-2.7 Finish.** As S4-1.10, with `verify` on Settings and the splash, and the palettes shot at each
  contrast level for the reviewer.

## Calls made in writing (each is the planner's, and the owner may overrule any)

- A layout applies to player 1, and "Put the controls back" goes back to the layout in use, not always to Normal.
- Adding a key that is another action's only key is refused in words, where a place still swaps.
- The early press is a core call (`takePress`), not something the reader does to `wasPressed`, so a game takes an
  early press only when it can act, and step 13a can use the same call.
- The shell ships no font; the game brings OpenDyslexic as it brings its other fonts, and the theme may name
  another readable font. Without the font the switch is not there (criterion 22).
- Palettes change colour tokens only. The shell's default look is nearly all grey, so its own table is small; the
  theme key is what lets a colourful game answer the setting. The player colours get drawn on the HUD so the
  palettes show there (criterion 19).
- The Back handler is off inside a frame, so on the site's example frames Back still leaves the page.
- On a touch screen with no keys and no pad the picker's preview has no caps, and key-only layouts are left out.

## Self-review

- Every queue row is covered: 4 (criteria 25, 26), 4-t1 (1 to 16), 4-t2 (17, 19 to 22), SPL-k (18), SPL-m (23).
- Every criterion names a check a program can run; 12, 21 and 22 also give the reviewer pictures.
- No unit owns a file another owns alone; the shared files are named with the merge rule.
- Open: D1 only. Nothing else waits on the owner.
- Plan audit round 1 (`audits/2026-12-03-step-4-1-plan-audit.md`, FAIL at 23f5f42): I1 to I7 and N1 to N5 are
  answered in criteria 2, 3, 6, 7, 11, 16, 18, 19, 20 and 22, the Files tables, Reaches and tasks S4-1.4, S4-1.6,
  S4-2.5 and S4-2.6. N6 (the live-state file) is deleted in the commit before the merge.
