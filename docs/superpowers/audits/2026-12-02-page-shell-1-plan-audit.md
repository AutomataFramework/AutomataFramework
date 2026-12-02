- Task: plan audit of Framework PR #68 (Stage 1b part B, the page around the game), cycle 1.
- Last commit examined: c01c485 (PR head); main read at fba5a89.
- Next step: the builder fixes I1 to I8 in the PR body; this reviewer rechecks only the changed plan.
- Open decisions: none for the owner (jsimgui already chosen, 00:44 UTC).

**c01c485 FAIL: 8 important**

Plan audit, 2026-12-02 00:47 UTC. Reviewer: Opus 5.5, medium. Read: `REVIEW.md` and `docs/superpowers/queue.md` from main
fba5a89, the PR body at c01c485, the 3D stage spec (`docs/superpowers/specs/2026-12-02-3d-stage-design.md`, merged in #66),
PR #67's body, and the shell, 2d and core files the plan names. Graphify at fba5a89: `openStage` is called by 2d `run`
`start()` and shell `begin()`; `createAudio` only by `connectSound()`; `createSettings` by `begin()` and
`settings.test.ts`. That matches `## Reaches` (index 160e329 to fba5a89 changed docs only).

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the spec
and relative to the codebase. Assume nothing. Verify everything.

## Important

**I1. Graphics cap formula breaks criterion 9.**
UNIT: plan, 2d line. REQUIREMENT: criterion 9 (Low at most 1 device pixel per game pixel scale, Medium 1.5, High the
screen's ratio). REASON: the plan has `fit` use `min(cap, scale * dpr)`, which caps the whole resolution, not the
pixel ratio. EVIDENCE: `packages/2d/src/features/stage/stage.ts:42` sets `setResolution(scale * dpr)`; with scale 2 on a
big screen, `min(1, 2 * 2) = 1` draws Low at half the shown size, far blurrier than the criterion says. Also that line
runs only when `!pixelArt`, so a pixel-art game's Graphics setting does nothing. EXPECTED: resolution is
`scale * min(cap, dpr)`, and the plan says what Graphics does for pixel art (nothing, and the setting is hidden, or a
stated rule). FIX: the plan's 2d line and criterion 9 in the PR body.

**I2. The `graphics` setting's range is wrong.**
UNIT: plan, `settings/settings.ts`. REQUIREMENT: criterion 9 (four choices: Auto, Low, Medium, High). REASON: the plan
stores `graphics: 0..4`, five values. EVIDENCE: plan line "`graphics: 0..4`". A stored 4 would pass `fits` and mean
nothing. EXPECTED: `0 | 1 | 2 | 3` with `fits: levelOf(v, 3)`, and a test that a stored 4 falls back to Auto. FIX: plan
text only.

**I3. "Language first" and "once per device" have nowhere to remember.**
UNIT: plan, `startup/startup.ts`. REQUIREMENT: criteria 2 and 10. REASON: `createSettings` already fills `language` from
the device on a first visit and keeps it, so nothing tells the start-up chain whether the player ever picked; the
flashing-lights warning "once per device" has no stored flag either. EVIDENCE: `settings/settings.ts` `base.language =
asked ?? first`, and `decode` returns the base when nothing is stored. EXPECTED: the plan names where each "already
answered" mark lives (for example `languagePicked: boolean` and `flashSeen: boolean` in `Settings`, each with `fits`),
and unit tests: a first visit asks, a stored mark skips, a one-language game never asks. FIX: plan text; the fields go
in the small `settings/` addition already shared with part A.

**I4. The `?debug` journey cannot pass with the test bundler as it is.**
UNIT: plan, criterion 11, `debug/debug.ts`. REQUIREMENT: criterion 11 ("without `?debug` the library is never
downloaded", journey checks the network log). REASON: the journeys bundle the test game into one file with code
splitting off, so a dynamic `import()` is either inlined (always downloaded) or left unresolved. EVIDENCE:
`tests/lib/bundle.ts:20` `codeSplitting: false`, one `main.js`. jsimgui also loads a `.wasm` file the plan does not
mention. EXPECTED: the plan names how the journey's build serves a separate chunk (code splitting on, chunks served by
the fixture) or a fixed route for the library and its wasm, lists `tests/lib/bundle.ts` under "Tests changed", and says
how a game built from `create-automata` keeps the split. Criterion 11's text names the owner's choice
(`@mori2003/jsimgui`, chosen 00:44 UTC) instead of "recommended". FIX: PR body only.

**I5. Ownership clash with the 3D stage build.**
UNIT: plan, `start/start.ts`, `start/api.ts`, 2d `openStage`. REQUIREMENT: owner rule, slices own their folders; 3D
spec U2. REASON: the merged 3D spec's U2 owns `shell/src/features/start/{start,api}.ts` and
`2d/src/features/stage/stage.ts`, and turns the stage into a core interface (`core/src/features/stage/**`); its line 211
says "The graphics setting that will pick the frame cap is 1b part B's". A cap added only to 2d `openStage` misses the 3D
stage, and both slices rewrite the same function. EVIDENCE: 3D spec lines 105 to 108, 201, 211. EXPECTED: the plan puts
the resolution cap (and any frame cap) on the stage interface the 3D build defines, says which merges first and that the
second takes main in, and adds the 3D spec's U2 files to its shared-files list next to 1e's. FIX: plan text.

**I6. The page-wide error guard can trip on harmless errors and loop.**
UNIT: plan, `page/guard.ts`. REQUIREMENT: criterion 6 (never a frozen page) and the drunk-grandma test. REASON: window
`error` also fires for the harmless "ResizeObserver loop" message and for cross-origin "Script error." from browser
extensions; an error thrown while the error screen itself draws would raise it again. EVIDENCE: the plan sends every
`error` and `unhandledrejection` to the screen with no filter or re-entry guard. EXPECTED: the guard ignores the
ResizeObserver message and errors with no `error` object from another origin (still logged), and shows the screen at
most once until Try again; a unit test for each. FIX: plan text and criterion 6.

**I7. Two pop-up messages, two dialogs.**
UNIT: plan, `parts/`. REQUIREMENT: cohesion; drunk-grandma test (one way things look). REASON: the shell already shows
one plain sentence through `host.notice` (`host/host.ts:36`, read by `screens/Screen.svelte`, set in `navigate.ts`,
`start/host.ts`, `saves-screen/files.ts`), and the flow's questions already use `questionScreen`
(`error/error.ts:18`). The plan adds `Popup` (role=status) and `Dialog` without saying how they relate. EXPECTED: the
plan says `notice` moves onto the pop-up queue (or why both stay), names the journeys that read `notice` under "Tests
changed", and says whether the flow's `{ ask, yes }` question becomes a `Dialog` or stays a screen. FIX: plan text.

**I8. A pop-up raised from `update` would fire again on every replay.**
UNIT: plan, criterion 7 (`events.emit('popup', { word })`). REQUIREMENT: the Event Queue rule the plan itself uses for
`buzz` and `playSound` (the pure update writes a line, the page plays it). REASON: `events` is the page's mitt bus
(`bus/bus.ts`); calling it from `update` runs it during replays and rollbacks, and `ShellEvents` has no `popup` entry
(`bus/` is not in this slice's owned list). EXPECTED: `popup(word)` and `takePopups()` in core beside `buzz`, drained by
the shell each frame; `events.emit('popup')` only for page code, with `popup` added to `ShellEvents` and `bus/` named
in the files list. FIX: plan text.

## Nits

- N1. Criterion 1 "from the first byte": the bar can only show once the shell's script runs. Say "before the game's files
  load", or add an inline bar to the template's `index.html` and say so.
- N2. Swipe back and iPhone Safari cannot be driven in the device matrix (browser profiles, Chromium; the owner has no
  iPhone). Test the observable proxy (`overscroll-behavior: none`, `touch-action`, the hidden button when
  `document.fullscreenEnabled` is false) and mark the rest "assumed to pass, not tested".
- N3. "New folders in the layer list after `error`": `debug/` reads `play` and `flow`, `startup/` draws screens, the
  version check needs to know play is on. Give the exact new order of `architecture.test.ts`; ducking under pause needs
  the screen from `navigate`, so say `start` wires it into `sound`.
- N4. Register the `page` kind with the others in `formats/formats.ts:165` so `automata content` shows its shape to
  agents; `page/page-file.ts` can hold the schema.
- N5. `buzz` is not sound: `core/src/features/haptics/` (or say why it sits in `audio/`).
- N6. `## Reaches`: the `Settings` type is also read by `host/host.ts`, `start/host.ts`, `sound/sound.ts` and the
  screens; list them.
- N7. Auto's "phone or tablet" test is not named: say `(pointer: coarse)` or similar, and how the journey sets it.

## Design patterns

Fit is good: Event Queue for `buzz` (and, per I8, pop-ups), Observer for the frame-rate watcher and version check, Chain
of Responsibility for the start-up steps, Service Locator kept as the context, State kept as the flow file. One addition:
the graphics levels are a small Type Object table (level to cap), which keeps Auto's step-down a lookup rather than
branches.

## Checked

Read only; no code ran. Graphify callers at fba5a89 for `openStage`, `createAudio`, `createSettings`.
