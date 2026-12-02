- Current task: plan audit 1 of the controls banner spec (Framework #107)
- Last commit: 16d62ba (the pull request's head when read)
- Next step: the plan thread fixes the Important findings; this auditor rechecks only the fix diff
- Open decisions: D1 (shell budget 5300 to 5800) and D2 (three slides or four) are the owner's; noted, not blocking

# Plan audit 1: the controls banner (`docs/superpowers/specs/2026-12-02-controls-banner-design.md`)

**16d62ba FAIL: 4 important**

Audited at `16d62ba` (the brief named `7e3427c`; the head has moved one commit since, adding queue rows CB-1 to CB-3,
which are audited here too). Read against `main` `d053a6d` and Framework #104's head `82c7de2` (still open, not merged).
Auditor: Opus 5.5, medium, fresh thread.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

## What was checked

- Graphify: the Framework index is at `44dce83` (12 hours behind `main`), so every answer was read again from the files
  at `d053a6d` and `82c7de2`. `createTouchState` has one caller, `begin()` (Graphify, confirmed by grep);
  `createNavigator`, `makeHost` and `createTouchState` are built nowhere else, unit tests included.
- Measured: `bun scripts/check-line-budgets.ts` at `d053a6d` gives shell 5224 of 5300, as the spec says.
- Read: `start/start.ts`, `start/page.ts` (`openBox`), `touch-controls/state.ts`, `navigate/navigate.ts`
  (`padFrame`), `remap/pad.ts`, `remap/capture.ts` and `start/host.ts` and `host/host.ts` and `screens/List.svelte` at
  `82c7de2`, `screens/Shell.svelte` (`keydown`, `padPress`), `screens/Screen.svelte` (splash), `screens/Steps.svelte`,
  `formats/formats.ts` (`pageSchema`, screen `back`), `top-bar/top-bar.ts`, core `input/read.ts` (keys on the window,
  mouse on the canvas only), `tests/lib/fixture.ts`, `tests/journeys/top-bar.spec.ts` (`framed`), the test game's
  `flow.json` and `controls.json`, `messages/en.json`, Examples `examples/core/*/main.ts` (`startGame(game)`).
- Confirmed right: the pad input ids (`button:0`, `stick:left`, `dpad`) match the bindings; `padName`, `keyName`, the
  `arrows` and `clickRight` words exist; the `ask` view kind exists; core's key listeners are on the window's bubble
  phase, so the strip's `stopPropagation` keeps arrow keys from the game and the menus (criterion 12); core's mouse
  listens on the canvas only, so a click on the strip is not a game click; `pageSchema` is a `strictObject`; the queue
  rows match the Units table.

## Findings

### 1. Important: the strip never shows in an example, because the room is measured on `document.body`

- UNIT: Task 5, "Produces" (the `ResizeObserver` on `root` and `layoutOf(root.clientWidth, root.clientHeight - ...)`).
- REQUIREMENT: criteria 1, 4 and 17.
- REASON: every example (and the test game) calls `startGame(game)`, so `root` is `document.body`. `openBox` makes the
  box `position:fixed; inset:0` and the bar is `position:absolute`, so the body holds nothing in flow and its
  `clientHeight` is 0. `0 - 52 - 96` is under 120, so `layoutOf` hides the strip on every page, and a
  `ResizeObserver` on the body does not fire when the window gets taller.
- EVIDENCE: `start/page.ts:68-76` (`openBox`), `top-bar/top-bar.ts:28` (`position:absolute`),
  Examples `examples/core/move-with-anything/main.ts:57` (`startGame(game)`), test game `src/main.ts:16`.
- EXPECTED: the room is measured where the box really sits: the window (`document.documentElement.clientHeight`,
  observed on `documentElement` or by `resize`) when `root` is the body, `root` otherwise; the strip's element is
  placed like the bar (`position:fixed` for the body, `absolute` otherwise, `bottom:0`).
- FIX: the spec only: Task 5's "Produces" says how the room is measured and how the strip is placed in both cases, and
  Task 4's `layoutOf` test names the body case. Files: the spec.

### 2. Important: a waiting remap takes a click, scroll or key on the strip as the action's new input

- UNIT: Task 2's `ignore`, Task 5's behaviour, the Reaches list.
- REQUIREMENT: criterion 7 ("Using the strip is not using a device") and criterion 10 (bindings change only by the
  person's choice on the Controls screen).
- REASON: `createCapture` listens on the window's capture phase for `pointerdown`, `wheel` and `keydown` while an
  action waits. Those run before the strip can stop anything, so with "Press a key…" showing, a click on Next binds
  the action to `click:left`, a scroll over the strip binds it to a scroll, and an arrow key in the strip binds that
  arrow. The watcher's `ignore` covers only the device store.
- EVIDENCE: `remap/capture.ts` at `82c7de2`, lines 18-31 (`keydown`, capture), 55-63 (`pointerdown`, `wheel`, capture).
- EXPECTED: an input on the strip never reaches a waiting remap; the remap still waits after it.
- FIX: the spec: `createCapture` takes the same `ignore` (an event inside the strip's element is left alone); add
  `remap/capture.ts` to "Files", "Reaches" and Task 5; add a journey to Task 6: a remap waits, Next is clicked and a
  scroll is made over the strip, the binding is unchanged and "Press a key…" still shows. Files: the spec.

### 3. Important: "Change ← →" is wrong on a screen with steps

- UNIT: Task 4, `placeOf` ("`changes` true when it has a slider or steps") and the menu row of the `hintsFor` table;
  criterion 9 ("Change where it has a slider or steps").
- REQUIREMENT: criterion 9 (the strip shows the current screen's controls) and the drunk-grandma rule (a hint that
  does not do what it says).
- REASON: steps are a − and a + button. On a screen, ← and → (keys) and the d-pad's left and right move the focus;
  they change a value only when the focus is on a slider (`input[type=range]`). On a steps-only screen the strip
  would say "Change ← →" and the arrows would move to the next row.
- EVIDENCE: `screens/Shell.svelte:120-127` (keys: only a range keeps ← →) and `:153-166` (pad: only a range steps);
  `screens/Steps.svelte` (two buttons).
- EXPECTED: Change shows only where the screen has a slider; steps are reached with Move and pressed with Choose.
- FIX: the spec: `changes` is true only when the screen has a slider; criterion 9 says "slider"; Task 4's test has a
  steps-only screen with no Change hint. Files: the spec.

### 4. Important: the Touch column of the table contradicts criterion 9 on the splash and in a waiting remap

- UNIT: Task 4's `hintsFor` table, rows `splash` and `remap`, column Touch (`hintTapAButton`).
- REQUIREMENT: criterion 9 ("On a splash: Skip. While a remap waits for its key: how to leave it as it was").
- REASON: on Touch the plan shows "Tap a button" in both places. A splash has no button (the whole splash is one tap
  target that skips), so the words point at nothing; and "Tap a button" does not say how to leave a waiting remap.
  The criterion and the table cannot both pass.
- EVIDENCE: `screens/Screen.svelte:57-77` (the splash is one `role="button"` that sends `skip` on a tap); spec lines
  75-78 (criterion 9) against lines 355-356 (the table).
- EXPECTED: one of the two, said once: either the Touch cells give the real way (splash: Skip with "Tap anywhere";
  remap: what a tap does while a key is awaited, read from `List.svelte` and `capture.ts`), with the new words in the
  Words table, or criterion 9 says Touch shows "Tap a button" on every screen and why.
- FIX: the spec's table, Words and criterion 9, and Task 4's test for those two cells. Files: the spec.

### 5. Nit: `device` is already a name in `begin()`

`start.ts` has `const device = ... 'es' : 'en'` (the language for the loading screen). Task 2 makes the watcher and
calls `device.poll()`. Name the watcher `currentDevice` (the spec's own example) or rename the language one.

### 6. Nit: the test helpers the journeys need are not in "Files"

`padHold` is not exported from `tests/lib/fixture.ts`, and nothing there pushes a stick or unplugs the pad (criteria 6
and 8 need both; the stand-in's `axes` and `connected` can be set through `window.__pad`). `framed` forces
`start = 'play'`, but criterion 9's journeys need the menu and the splash, so the moved helper needs a way to keep the
game's own start. Add `tests/lib/fixture.ts` to "Files" and "Reaches" with those three changes.

### 7. Nit: the word `controlsBanner` repeats `controls`

`messages/en.json:12` already has `controls` "Controls". The spec's own rule ("existing words are reused where they
fit") says to use it.

### 8. Nit: no Back hint on a screen whose way back is in the flow, not a button

The pause screen has no `"back": true` but Escape and B leave it (`flow.json:35`, `"back": "play"`). `placeOf` takes
`back` from the screen's button only, so the pause screen shows no Back. Consider `back` true also when the flow
entry has an `on.back`.

### 9. Nit: "scrolls sideways by itself" is unclear

Task 5 says a long hint line "scrolls sideways by itself"; criterion 13 says the hints scroll sideways inside the
slide. If it means a line that moves on its own, say it stops under Less motion and reduced motion; if it means a line
a person can swipe, say so. The spec already names the iPad nested-scroll guess.

## Open owner decisions (not blocking this audit)

- D1: shell budget 5300 to 5800 (card asked 14:56 UTC). The measured 5224 holds; 5267 after #104 was not measured
  here.
- D2: three slides or four. The "If the owner picks four slides" section is complete for the slide list, the words and
  the follow rule.

## Queue rows

CB-1, CB-2 and CB-3 match the Units table (lanes, waits, criteria). No finding.
