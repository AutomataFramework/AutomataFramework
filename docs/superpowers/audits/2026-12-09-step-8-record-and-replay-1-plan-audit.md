6321f84 FAIL: 4 important

- Current task: plan audit 1 of step 8 Record and replay (`specs/2026-12-09-step-8-record-and-replay-design.md`,
  queue rows 8, 8-t, 8-q, 8-i, DBG-b, DBG-n1, DBG-n2, PG-f N13, 8-w to 8-r, four owner-rules lines) at 6321f84.
- Last commit: the plan commit read is 6321f84 (branch `claude/project-thread-0sfurj`, draft #185), audited
  2026-12-09T06:56Z.
- Next step: the planner fixes I1 to I4; this auditor rechecks only the change.
- Open decisions: none blocks; D1 is the owner's, D2 to D5 were taken under the owner's 04:55 UTC word and are listed.

# Plan audit 1: step 8, Record and replay

Auditor: Opus 5.5, medium, fresh thread, `review` skill. Read: the spec, the queue and owner-rules diffs against
`main` ff44f30 (= the spec's base; `main` has not moved), `CLAUDE.md`, `REVIEW.md`, `history.md` (Standing
permissions, Lessons), `owner-rules.md`, step 7's spec as the model and its plan audit 1, the mockup source
`/mnt/project-files/step-8-mockup/index.html` (all its text), and the code at 6321f84. Graphify at 69c248d (callers
of `startLoop` and `drawFrame`: the same as the spec's Reaches, with the shell's calls found by search as it says).
Line budgets run here: `bun scripts/check-line-budgets.ts` at 6321f84.

## What holds (checked, not assumed)

- **Budget sums.** `tests/parts.ts` at `main` totals 8300; step 6's spec takes it to 8650 (its line 66), the
  04:35 UTC card adds 10 (8660), step 7's spec takes it to 9100 (its line 551). Step 8 adds `replay` 250 + `fold`
  150 + (`screens` 600 + `root` 350 - 850) 100 = 500: 9600, as D3 says. Every "after step 8" row is its "after
  step 7" row plus the Files table's lines (base 773+17, pieces 699+10, banner 513+16, controls 380+12, fold 110,
  replay 205, screens 836-295+18, root 295+10, play 300+30, navigate 401+24, debug 188+45+57, facade 215+8, start
  694-45+8+7). `Shell.svelte` is 287 lines at `main`, so 295 after steps 6 and 7 is believable; S8-1.1 recounts.
- **Layers.** `Shell.svelte` imports `hud`, `theme`, `settings`, `remap`, `host`, `touch-controls`,
  `frame-counter`, `parts`, `access`, `saves-screen` and `screens`: all below `root` where the spec puts it, and
  only `start` imports it. `replay` and `fold` go below `screens` and import only lower parts.
- **D3 follows the owner's rule** (2026-12-02 15:39 UTC: split, not raise): no part that stays whole is raised.
- **Core facts.** `startLoop` (`input/loop.ts`) has the 1/60 s step, `owed`, the 100 ms cap and a `draw()` with no
  argument, as criterion 1 and 2 start from. `rebuild` (`saves.ts` line 64) clears presses and the checkpoint, then
  `restore` and `attach`: the one way back from JSON that `restoreState` can take over (DRY). `recordPlay` keeps runs
  inline, so a shared run helper is real reuse. The test game calls `checkpoint()` at each star
  (`tests/fixtures/test-game/src/game.ts` line 115), so D2's dots fill themselves there.
- **Criterion numbers that are arithmetic.** 600 frames of 1/60 s at 0.01 give 6 steps, at 10 give 6000; a 2 s late
  frame is capped at 100 ms, so 6 steps at 1 and 60 at 10; Game speed 50% gives 90 ticks in 3 s; the debug window
  at 25% gives 30 in 2 s and at 10 times 1,200; 36,000 ticks hold 120 Mementos at 300 each.
- **Owner principles.** Nothing a game counts is in the shell (the bar, dots and win card name no gate or star; the
  HUD is the game's file). Drop-downs, not tabs, on the two long screens, with the "about eight rows" line written
  in the shell's README. No reset icon and no caption on Game speed (owner 13:09 and 13:12 UTC 12-08; "Put the
  controls back" stays as words, as `owner-rules.md` line 85 says). Mockup first: D1 is the owner's approval. KISS,
  DRY, YAGNI, SOLID and separation of concerns are each named where they bite (Global constraints), and the
  choices hold up: speed is one multiplication; one `restoreState`; one command table; no round kept without the
  button.
- **Mockup against spec.** Speeds as words, Slow half and Normal and Fast double; the line drags; Watch again at the
  end; the cross where pause was; Game speed 50% to 100% in tens under Playing, no reset; one drop-down open at a
  time, all closed first, Back always leaves; folded debug bar 44 high, Speed 1% to 10 times. The two places the
  spec goes past the mockup are named under "Calls made in writing" (pad up and down change the speed; the focus on
  return is step 7's remembered place rather than the heading).
- **D2 to D5.** Each is the recommended answer, taken under the owner's 2026-12-09 04:55 UTC word (message id as in
  the coordinator's notes), listed with what it costs to reverse. D2 is a simple fill of the dots, which meets the
  owner's 05:49 UTC condition. D4 is the owner's own answer for steps 5 to 7. D5 keeps a replay quiet except at
  Normal and never touches saves.
- **Lessons carried:** one spec pull request and one audit round; parts by files on one branch; the 212 px box
  (`REVIEW.md`); keys tapped, not held; a new check names what turned it red; the template's readers run; the
  coordinator starts critics; step 7's audit 1 I2 (two parts on one file) checked again, and found once more (I3).
- **Lanes and units.** S8-1 lane 2 (`packages/core/`, `packages/shell/`, `playwright.config.ts`), S8-2 and S8-3 lane
  2; `preview` packages are published by `scripts/publish-preview.ts` after each merge (`this-repo`), so S8-2's wait
  needs no new permission. Models per role match Settings and the owner's 18:02 UTC rule.

## Findings

### I1. `has-replay` has no owner, and today's code would show the button whenever there is no save

- UNIT: criterion 10 (`"when": "has-replay"`); parts S8-1a, S8-1c, S8-1d; `screens/Screen.svelte`.
- TAG: Important.
- REQUIREMENT: criterion 10: the button "shows only while a finished round is kept"; "Building S8-1 in parallel":
  no two parts write one file, and a later part reads only what this spec fixes.
- REASON: a button's `when` is decided in `Screen.svelte`'s `shows` (lines 29 to 31), which S8-1d owns. S8-1a adds
  `has-replay` to the schema and the `host.hasReplay` stand-in, S8-1c sets the atom, but no part is told to read it
  in `shows`, and S8-1d's tasks (S8-1.7, S8-1.8) never mention it.
- EVIDENCE: `Screen.svelte` line 31, `return (item.when === 'has-save') === saved`: for `has-replay` that is
  `false === saved`, so the button would show on every win card with no save and hide when a save exists.
- EXPECTED: one named part writes the `has-replay` line in `shows` against `host.hasReplay`, with a test.
- FIX: in the spec only: give the line to S8-1d (it owns `Screen.svelte` and starts after S8-1a's stand-in), add it
  to S8-1d's row, the Files row for `Screen.svelte` and task S8-1.7, with a unit or journey case (button hidden with
  `hasReplay` false and a save present; shown with it true). Files: the spec.

### I2. `"from": "tap"` is not in S8-1a's list for `formats.ts`, and no later part may add it

- UNIT: criterion 20 (the tap switch as its own list); S8-1a's row and Files row for `formats/formats.ts`; S8-1d.
- TAG: Important.
- REQUIREMENT: "Building S8-1 in parallel": `formats/formats.ts` "stay[s] S8-1a's, and no later part edits" it;
  "This spec fixes what the later parts read from the first two".
- REASON: S8-1d must list `{"from": "tap"}` in `controls-screen.json`, but the list's `from` is a closed Zod enum,
  and S8-1a's formats work is named as "the setting's name, `sliderRanges`, the `section` row, `has-buttons`,
  `has-replay`" (its row, and Files: "`gameSpeed` in `settingNames`; `sliderRanges`; the `section` row;
  `has-buttons`; `has-replay`"). The S8-1d build would stop on a schema error and go to the coordinator.
- EVIDENCE: `formats.ts` line 95: `from: z.enum(['saves', 'languages', 'controls', 'credits', 'touch', 'presets',
  'palettes', 'layouts'])`; no `tap`.
- EXPECTED: S8-1a adds `tap` to the enum with the rest, so S8-1d starts from it.
- FIX: add "`tap` in a list's `from`" to S8-1a's row, its Files row and task S8-1.1 (a schema case: `tap` read).
  Files: the spec.

### I3. `controls-banner.spec.ts` is written by two parts

- UNIT: S8-1c's row ("the new cases in `loop.spec.ts` and `controls-banner.spec.ts`") and S8-1d's row ("every step
  of an existing journey that must open a drop-down first"); Reaches lists `controls-banner` among the journeys
  that pass through Controls.
- TAG: Important.
- REQUIREMENT: "S8-1 is cut into five parts that own different files, so no two threads write the same file"; a
  merge that is not clean stops the part.
- REASON: the journey reads key rows on Controls, which criterion 18 hides inside the closed "Your keys" drop-down,
  so S8-1d must add `openSection` steps to it while S8-1c adds criterion 16's case; S8-1c and S8-1d can write at the
  same time (S8-1d runs "beside" others once S8-1a reports).
- EVIDENCE: `packages/shell/tests/journeys/controls-banner.spec.ts` lines 224 to 229 (and the same shape at 274,
  353, 396): `send('controls')`, then `page.locator('.automata-shell button.key').first()` and reads its text.
- EXPECTED: one part owns the whole file.
- FIX: name one owner for `controls-banner.spec.ts` (S8-1d is simplest: it writes its `openSection` steps and,
  once S8-1c reports `focusKind` and the hints, criterion 16's new case; or S8-1c with the helper from S8-1d), and
  say it in both rows and in "Reaches". Files: the spec.

### I4. Criterion 24's cost check cannot run as written, and contradicts criterion 4

- UNIT: criterion 24 ("the test game's update time at the median of 600 ticks on the `computer` profile is within
  10% of `main`'s, measured in the same CI run"); "Review focus" second line.
- TAG: Important.
- REQUIREMENT: CLAUDE.md "A check is a test that fails by itself"; `build`: every criterion has a check a program
  runs.
- REASON: (a) no CI job builds `main` beside the pull request's head, no part owns making one, and a CI workflow
  change is lane 3 that this lane 2 unit does not plan; (b) the test game's update is a few hundredths of a
  millisecond, where a 10% gate between two builds is noise, so it would be flaky (the flaky cap); (c) the premise
  "with no replay button, no Game speed row and no `?debug` ... costs what it did" is false for every 2D game, since
  criterion 4 has the stage add a `beforeStep` listener whenever it opens.
- EVIDENCE: no `bench`, `origin/main` or `merge-base` anywhere in `.github/workflows/` or `scripts/` at 6321f84;
  criterion 4: "The 2D stage adds one such listener when it opens".
- EXPECTED: a check that runs in one build and fails by itself.
- FIX: replace the timing gate with deterministic cases: `session.test.ts` spies that with no `watch-replay` button
  no round is noted and no Memento is serialized; `loop.test.ts` that with no `speed` the loop calls `step` exactly
  as today (already in criterion 1); a 2d unit case that the places listener writes one entry per thing with
  `position2D` and nothing else. Keep a measured update time as a number in the pull request body, not a gate. Fix
  the "Review focus" line to match. Files: the spec.

### Nits (noted; fix when the spec is next touched)

- N1. Criterion 4's "draw where it is" after a load or a jump rests only on "tick is the noted tick plus 1". A load
  of a save whose tick is exactly the noted tick plus 1 (an Autosave loaded on the tick after it was written) would
  blend from entities of the old world, matched by id. Add: `places.ts` forgets everything when the state is
  restored or made new (a call from the stage on `restore`/`newState`, or a generation number), with that case.
- N2. Criterion 14's journey counts dots "against the stars caught", but `dotsFor` hides a dot within 12 px of the
  one before; two stars caught close together would fail it. Count against `dotsFor(marks, …)` or feed a round with
  stars spaced apart, and say which.
- N3. The parts table leaves out `access` (`narrate.ts` +3; 366 of 450 at 6321f84, so room) and the tools package
  (+12; 1612 of 3000). Add both rows so "parts not in the table gain no line" stays true.
- N4. `automata check`'s words (`packages/tools/src/features/check/words.ts` line 11) reads only `label`, `title`,
  `above`, `words`, `ask`, `role`: a section's `padLabel` would go unchecked. Name `padLabel` in S8-1d's check.
- N5. The queue rows DBG-n1 and DBG-n2 point at "criterion 23"; the spec puts them in criterion 22 (its line 358
  and Self-review).
- N6. For the owner's look at D2: dots and the Autosave share `checkpoint()`, so a game cannot have one without the
  other (a game that autosaves often gets many dots; one that wants dots at kills autosaves at kills). It is listed
  as reversible; worth one line in the "Approvals taken" table so the owner sees the trade.

## Edge cases

- Leaving mid-request: hidden page during a replay, reload, a cancelled drag, Back with a drop-down open, a debug
  drag let go outside: each has a named test (spec "Edge cases" first line). PASS (plan).
- Slow or failed network: `replay.spec.ts` offline with 0 new requests; `debug-window.spec.ts` with the library
  request aborted. PASS (plan).
- Smallest phone: criteria 13, 19, 21 measured on the small phone both ways and in the 640 by 360 page's 212 px box
  (`REVIEW.md` Lesson). PASS (plan).
- WebKit: `replay`, `game-speed`, `drop-downs` and `draw.spec.ts` on `tablet` in CI; `debug-window` on WebKit left
  to the owner's walk and marked "assumed to pass, not tested" until then. PASS (plan).

## CI

The plan commit 6321f84 changes three docs only; this audit judges the plan, not a build. Its CI is the planner's
to report before the merge.

## Verdict

6321f84 FAIL: 4 important (I1 to I4). Every one is a change to the spec only. On a recheck this auditor reads only
the fix diff and gives its verdict in words.
