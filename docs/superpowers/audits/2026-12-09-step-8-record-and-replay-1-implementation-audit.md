4bd26b4 FAIL: 4 important

- Current task: the one review of Framework #193 (step 8 Record and replay, lane 2) at head 4bd26b4.
- Last commit: this audit file, on `claude/project-thread-adk6y1` (cut from `main` 03d8861).
- Next step: the builder (S8-1c) fixes I1 to I4; this reviewer rechecks only those fixes.
- Open decisions: none.

# Step 8 Record and replay: implementation audit 1 (Framework #193)

Reviewer: Opus 5.5, medium (the owner chose Opus while Fable 5.2 is at its usage limit). Read 2026-12-09 20:25 to
20:30 UTC. Head examined: `4bd26b4490c24b1bbc2981397ff0757a336f4fda` (branch `claude/project-thread-ehbnvb`, base
`main` 03d8861). Read: `CLAUDE.md`, `REVIEW.md` and `owner-rules.md` from `main`, the skill `review`, the spec
`2026-12-09-step-8-record-and-replay-design.md` (criteria, edge cases, boundaries, Reaches), the Gauntlet log, the
pull request body, and the whole diff against `main` (145 files). Graphify (index at 03d8861, reindexed 20:20 UTC)
for callers; it holds no edge from `.svelte` files or across the package names, so those readers were found by search.

## Verdict

FAIL: 4 Important. All four are in the pull request body and in tests: no product code is found wrong. Lint,
typecheck, 1116 unit tests, the line budgets and every CI job at the head pass.

## What ran, at 4bd26b4

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` | ok |
| `pnpm lint` (oxlint, `bun fmt --check`) | clean, 570 files formatted |
| `pnpm typecheck` (`bun check`, `svelte-check`) | 0 errors in 434 files; 29 Svelte files, 0 errors |
| `pnpm test` (`bun test --isolate`) | 1116 pass, 0 fail, 161 files |
| `bun scripts/check-line-budgets.ts` | every part within its budget (tightest: `look` 550/550, `controls` 400/400, `play` 350/350) |
| Mutation: `ninetieth` put back to the median, in a scratch worktree | `select-browser-tests.test.ts` 2 fail (AC6 and AC2 cases), 65 pass: the new checks bite |
| `npm view mediabunny time` | 1.66.4 published 2026-11-24 10:36 UTC, 15 days before the pin; licence MPL-2.0 |
| `curl` the preview link | 200 |
| Commits | every one authored and committed by McThayDT; no Co-Authored-By, Claude-Session or "Generated with" line; every non-merge commit has `Checked:` |

CI at 4bd26b4 (runs 48395745624 `ci`, 48395745596, 48395745606 `preview`), every job read from the API, all
`success`: gate, browser-all, browser 1 to 10 of 10, build, test, lint, typecheck, budgets, rules, plan,
commit-authors (twice), private-names (twice), preview. The `plan` job ran the whole browser suite (the diff is not
docs only) with `main`'s recorded times (cache `browser-times-v1-03d8861…`). No job was red, so no log of a red job
was to be read.

## The three checks the coordinator asked for

1. **The debug-window flake has its file and its cause: PASS.**
   `docs/superpowers/flaky/2026-12-09-debug-window-212-folded-bar.md` names the test, the run and job it failed in
   (48380961613, job 148578708711, `[small-phone]`, at abf88be), the cause (the folded bar follows the page one frame
   later, through `requestAnimationFrame` in `debug-frame/frame.ts`, and the test measured once before that frame),
   "never retried to green", the fix and the commit that closes it. The test now polls until the bar is clear of the
   chip, the pause button and every control. It is not looser: a bar that stays on any of them still fails after the
   5 s poll, and the commit's `Checked:` line records it red with the bar held at `spots[0]`.
2. **`weigh()` and the 90th percentile did not loosen a check: PASS.** 4bd26b4 changes only the weight of a pair
   with no recorded time. Both rewritten tests are stronger than before: AC6's case now asserts equality with the
   missing pair at 900 and inequality with it at 300 (the median), and AC2's case pins 60,000 for six known times. Put
   back to the median, both fail (above). The "a time that is not a number" case is renamed only; its assertion is
   unchanged. The owner's line (20:15 UTC, "Yes, count them as long") is in `owner-rules.md`, and the two sized-CI
   specs and the `this-repo` Sized runs line say the same.
3. **The shards-test speed-up (6d6e791) did not loosen a check: PASS.** `estimate` now reads each order's place map
   from a `WeakMap` keyed by the order array instead of building it on every call. The answer is the same as long as
   no order array is changed after it is first used: none is (`scripts/select-browser-tests.ts` and its test never
   push, sort or splice an order in place, searched). No test's timeout, count or assertion changed in that commit;
   all 67 selector tests pass.

## Findings

### I1. `## Reaches` leaves out the readers of several changed exports

- UNIT: pull request body, `## Reaches`.
- TAG: Important.
- REQUIREMENT: `REVIEW.md` Order 2 ("every changed exported symbol's callers are listed … A caller left out is
  Important"); the `review` skill.
- REASON: the body points at the spec's Reaches (written at 69c248d, before the build) and says it is "filled in …
  as the parts land"; it never was, and the build changed exports the plan did not.
- EVIDENCE (search, as Graphify holds no `.svelte` or cross-package edge; `graphify_callers` on
  `theme/classes.ts` `button` and `saves.ts` `rebuild` came back empty for that reason):
  - `theme/classes.ts` `button` (a `lineUp` row now wraps), `growing` and `switchSide` (`ml-auto`): read by 19
    files, every screen's rows among them (`screens/Button`, `Switch`, `Slider`, `Steps`, `List`, `Screen`,
    `saves-screen/SaveCard`, `parts/Dialog`, `Popups`, `Progress`, `loading/Loading`, `access/Captions`, the
    `controls-screen` rows). So screens step 8 does not otherwise touch (Settings, Sound, Language, the saves, pause)
    are reached, and their journeys and pictures with them.
  - `host/host.ts` `Host`: five new required members (`replay`, `hasReplay`, `focusKind`, `files`, `film`) and the
    types `Film` and `Files`; every reader of the `host` context and every stand-in host.
  - `remap/pad.ts` `PadCommand` and its button table (buttons 2, 3, 4, 5 now mean video, picture, slower, faster):
    `createPadReader`'s readers (`navigate.ts`, `remap.test.ts`).
  - core `audio.ts` `createAudio` (`buffer`): `sound/sound.ts` `connectSound`; core `index.ts` new exports
    `restoreState`, `slowMotion`, `takeSlowMotion`, `recordRound`, `seekRound`, `takeSounds`, `Ask`, `Round`.
  - `access/narrate.ts` `createNarrator` and `access/access.ts` `createAccess` (`word` takes inputs).
  - `settings/settings.ts` `Settings` (`gameSpeed`): every settings stand-in (`presets.test.ts`, `settings.test.ts`).
  - tools `check/sections.ts` and `commands/check.ts`: `automata check`'s readers (the tools' tests, the `newcomer`
    journey, the starter).
  - `scripts/select-browser-tests.ts` (`weigh`, `estimate`): `ci.yml`'s plan and browser jobs and
    `tests/scripts/select-browser-tests.test.ts`; and `.claude/skills/this-repo/SKILL.md`.
- EXPECTED: `## Reaches` lists each of these with its readers and the tests that ran for them, and drops "filled in
  … as the parts land".
- FIX: the pull request body only.

### I2. Changed journey steps and tests that the body does not name

- UNIT: pull request body, "Changed journey steps" and "Test files changed outside S8-1c's list".
- TAG: Important.
- REQUIREMENT: criterion 20 ("each such step is named in the pull request"), criterion 24 ("No existing journey
  step changes but those named, with why"), `REVIEW.md` Lesson "A new or changed check in a test: the body names the
  change that turned it red".
- REASON: three changed files with changed steps or checks are not named.
- EVIDENCE: `git diff origin/main...4bd26b4`:
  - `packages/shell/tests/journeys/look.spec.ts`: the text-size and contrast cases now open "Seeing" first
    (`openSection(page, 'Seeing')`, lines 322 and 360).
  - `packages/shell/tests/journeys/motion.spec.ts`: three Less motion cases now open "Hearing and speech" first
    (lines 98, 107, 131).
  - `tests/scripts/select-browser-tests.test.ts`: the AC6 and AC2 "median" cases are rewritten for the 90th
    percentile (4bd26b4); the commit names it, the body does not.
- EXPECTED: each is named in the body with why (the first two by criterion 20's drop-downs; the third by the owner's
  20:15 UTC card, with "red with the median put back").
- FIX: the pull request body only.

### I3. Criterion sentences with no check

- UNIT: `packages/shell/tests/journeys/drop-downs.spec.ts`, `replay.spec.ts`, and the unit tests of `play/session.ts`
  and `navigate/navigate.ts`.
- TAG: Important.
- REQUIREMENT: the spec's criteria are "each a test, a measured number, or a picture"; `CLAUDE.md` "A check is a
  test that fails by itself"; `REVIEW.md` Order 1.
- REASON: these sentences of criteria the body ticks, or that are this pull request's, have no test that fails
  without them (searched every file under `packages/shell/tests`).
  - Criterion 18: "If the open one closes while a row in it has the focus, the focus goes to its heading" (the code
    is `fold/drop.ts` `settle`, line 21; no test closes a drop-down with a row focused; in WebKit a click does not move
    the focus to the heading, so this is the path a tablet takes). "It opens with the shell's own move (anime.js), at
    once with Less motion" (no test reads the rows' fade or its absence). "Escape, B and the browser's Back always
    leave the screen, open or not": Escape and B are tested; the browser's Back is not, on a drop-down screen.
  - Criterion 11: "The line is a slider to a screen reader (its value read as '9 seconds of 24') … with 'Read menus
    out loud' on each is said as it takes the focus" (`ReplayBar.svelte` line 57 writes `aria-valuetext`; no test
    reads it or what is said).
  - Criterion 12: "when it is not … one warning says the round did not play back the same and names those two
    causes" (`round/round.ts` line 104; no test reads the warning).
  - Criterion 10: "A game whose flow handles `watch-replay` itself keeps the event" (`navigate.ts` line 289,
    `flow.handles('watch-replay')`; no test).
- EXPECTED: one failing-first case each: a `drop-downs.spec.ts` case that focuses a row, closes its drop-down by a
  click and reads the focus on the heading; one that reads a running fade on opening at Normal and none at Less
  motion; one that leaves with the browser's Back with a drop-down open; a `replay.spec.ts` (or unit) case for the
  line's `aria-valuetext` and the spoken name with "Read menus out loud"; a `session.test.ts` case that a round whose
  game reads `Math.random` warns once with both causes; a navigator or journey case where a flow handling
  `watch-replay` gets the event and no replay opens. Each named in the body with the change that turns it red.
- FIX: those test files and the body; no product file unless a new case finds a fault.

### I4. The body's criteria list and status say less than is done, and one line contradicts the code

- UNIT: pull request body.
- TAG: Important.
- REQUIREMENT: `CLAUDE.md` "Report honestly … Before reporting a status, read it again from its source"; the
  acceptance criteria are the stop condition ("Each is ticked here with its test once it passes").
- REASON: at 4bd26b4 the body still shows criteria 1, 5, 6 and 17 to 24 unticked, though their tests are in and pass
  (`loop.test.ts`, `round.test.ts`, `slow-motion.test.ts`, `section.test.ts`, the tools' check cases, `open.test.ts`,
  `drop-downs.spec.ts`, `debug-window.spec.ts`, `place.test.ts`, `debug.test.ts`, the `session.test.ts` spies); it
  still says "Draft while the parts build … Next: the Gauntlet rounds" (the log says every S8-1 piece meets the bar);
  and "Not done: the controls strip still lists the replay's keys while a video is made" contradicts round 1's fix in
  the same body and `hints.ts` (`place.kind === 'saving'` gives only Stop) with its `hints.test.ts` case. The Lane
  line also leaves out `scripts/` and `.claude/skills/this-repo/SKILL.md`.
- EXPECTED: each criterion ticked with its tests (once I3's are in), the status paragraph as of the head, the stale
  "Not done" line removed, and the Lane line naming every path class the diff touches.
- FIX: the pull request body only.

### Nits (noted; fixed when the file is next touched)

- N1. `scripts/select-browser-tests.ts` `ninetieth`: its comment says "by nearest rank", but `floor(0.9 * n)` takes
  one rank higher than nearest rank (`ceil(0.9 * n) - 1`) whenever `0.9 * n` is whole (ten times gives the largest).
  Harmless for packing; the comment or the index should agree.
- N2. The same comment dates the owner's word 19:44 UTC; `owner-rules.md` and the commit say 20:15 UTC.
- N3. 4bd26b4 leaves lines over 120 columns in `.claude/skills/this-repo/SKILL.md` (line 56) and in the two sized-CI
  specs (the 90th-percentile sentences). The rules-length test counts rows, so it does not catch it.
- N4. The spec's Boundaries still lists "a picture or video made from a replay" as not built; criterion 11a replaced
  that (owner, 16:14 UTC).
- N5. `placesIn`'s `WeakMap` is right only while no order array is changed after its first use; a line saying so
  beside it would keep it true.
- N6. Pictures for the screens page (slice end, row 8-s): the project files hold the replay at five boxes, but the
  drop-downs and 11a's buttons only on the small phone, and none of the debug window, the Game speed row, or the
  screens I1 shows `classes.ts` reaches. The slice end shoots them at the three sizes.
- N7. Each budget "split" grows the total (`base` 800 to 600 + 400, `pieces` 768 to 450 + 450, `banner` 575 to
  520 + 100). Within the owner's 14:23 UTC word; worth a line in the retrospective.

## Criteria (unit S8-1), as read at 4bd26b4

| Criterion | Evidence | Result |
|---|---|---|
| 1 Game speed in the loop | `loop.test.ts` cases at 94 to 187, the hash at 0.5, 1, 2 | PASS |
| 2, 3, 4 | out of step 8 (owner, 14:23 UTC) | n/a |
| 5 A round kept | `round.test.ts` 105 to 225 (every 37th tick, 40,000 ticks, marks, ends) | PASS |
| 6 Slow moment | `slow-motion.test.ts` | PASS |
| 7 `speedOf` | `speed.test.ts`, `session.test.ts` | PASS |
| 8 Game speed | `game-speed.spec.ts` (CI), `settings.test.ts` | PASS |
| 9 Round only with the button | `session.test.ts` 289 to 342 | PASS |
| 10 Watching | `replay.spec.ts` 94, 181; `shows.test.ts` | gap: I3 (a flow that handles the event) |
| 11 The bar | `viewer.test.ts`, `replay.spec.ts` | gap: I3 (screen reader) |
| 11a Video and picture | `film.test.ts`, `plan.test.ts`, `mixdown.test.ts`, `downloads.test.ts`, `save-replay.spec.ts` | PASS |
| 12 Exact | `replay.spec.ts` 238, 493 | gap: I3 (the warning) |
| 13 Bar never covers | `replay.spec.ts` 421 | PASS |
| 14, 15 Dots; what a replay does not do | `dots.test.ts`, `replay.spec.ts` 200, `session.test.ts` 365 | PASS |
| 16 The strip | `hints.test.ts`, `controls-banner.spec.ts` | PASS |
| 17 Section row | `section.test.ts`, tools `check.test.ts` 122 to 140, `shows.test.ts` | PASS |
| 18 How it behaves | `open.test.ts`, `drop-downs.spec.ts` 52, 93 | gap: I3 |
| 19, 20 Card height; Accessibility and Controls fold | `drop-downs.spec.ts` 141, 249 | PASS (steps named: I2) |
| 21, 22, 23 Debug window | `debug-window.spec.ts`, `place.test.ts`, `debug.test.ts`; `things`, `page` | PASS |
| 24 Quality bar | six message files; budgets; spies in `session.test.ts` 289 and `loop.test.ts` 145; update time in the body | PASS but for I2 |

## Edge cases

- Leaving mid-request: `replay.spec.ts` "a page hidden 2 s into a replay comes back paused" and "a drag let go
  outside the bar, or taken by the browser"; `drop-downs.spec.ts` Back with one open; `debug-window.spec.ts` drag
  kept on the page. Ran in CI run 48395745624 (browser 1 to 10, all success). PASS.
- Slow or failed network: `replay.spec.ts` "offline after the start … with no request"; `debug-window.spec.ts`
  "with the debug library's request failed". CI, as above. PASS.
- The smallest phone: `replay.spec.ts` 13 in the 212 px box and upright; `drop-downs.spec.ts` 19; `debug-window.spec.ts`
  21 on `small-phone`. CI, as above; pictures in `/mnt/project-files/step-8-gauntlet/s8-1c-shots/` read (the bar
  one row in the box, two rows upright, the picture clear of it). PASS.
- WebKit: `replay`, `save-replay`, `game-speed`, `drop-downs` join `tablet` in `playwright.config.ts`; they ran in
  CI's browser pieces (WebKit `tablet` profile), all success. `debug-window.spec.ts` runs on `small-phone` and
  `computer` only; on WebKit it is "assumed to pass, not tested" until the owner's walk (SE-4), as the spec says. PASS.

## Also checked

- Mediabunny 1.66.4 is pinned exactly in `packages/shell/package.json` only, kept outside the built shell
  (`vite.config.ts` `external`, `build.test.ts`'s runtime list), loaded only when a replay shows its buttons; its
  owner-rules line (16:22 UTC) is in. `THIRD_PARTY_NOTICES.md` lists only what the shell bundles (jsimgui), and
  anime.js, likewise a runtime package a game installs, is not in it either, so no line is owed there.
- Parts: every new part sits below its readers (`architecture.test.ts` passes); no budget was raised in place; each
  split carries the owner's 14:23 UTC word.
- The preview link line is in the body and the link answers 200; the `preview` job passed at the head.
- Patterns named in the body match the code: event sourcing with Mementos (`plays/round.ts`), Command
  (`replay/commands.ts`), State (`replay/viewer.ts`), ports and adapters (`ReplayPort`, filled by `round/round.ts`),
  Game Loop (`startLoop`'s `speed`).
