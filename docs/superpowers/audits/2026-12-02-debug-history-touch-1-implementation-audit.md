# Audit 1 of #113: debug changes list, worst frame, named timers, `?touch`

- Current task: lane 2 review of pull request #113 at f1c85bc.
- Last commit: f1c85bc (the head examined; this file is the only thing added on top). Written 2026-12-02 16:03 UTC.
- Next step: the builder fixes findings 1 and 2 (a body edit, a commit message) and messages this reviewer.
- Open decisions: none.

**f1c85bc FAIL: 2 important**

Reviewer: Fable 5.2, medium. Read from `main` (ddbc321): `REVIEW.md`, `docs/superpowers/features.md`. Then the body's
acceptance criteria, `## Reaches` and the diff `origin/main...f1c85bc` (17 files, +322 −24).

## What ran, at f1c85bc

| Check | Result |
| --- | --- |
| `pnpm lint` | pass (395 files formatted) |
| `pnpm typecheck` | pass (291 files, svelte-check 18 files, 0 errors) |
| `pnpm test` | 562 pass, 1 fail: `the real repo is under every budget` (`shell`). Expected, see "Not findings" |
| Journeys `page`, `things`, `access`, `inputs`, profile `computer` | 42 pass, 3 skipped by profile, 0 fail |
| CI on f1c85bc | `browser 1..6 of 6`, `browser-all`, `build`, `lint`, `typecheck`, `rules`, `private-names`, `commit-authors`, `preview`: success. `budgets`, `test`, `gate`: failure (the shell budget) |
| Preview, driven by hand in Chromium at 1280×720 | see "Walk" |

Not run here: the tablet (WebKit) and small-phone profiles; CI ran them green. The owner's Mac, iPad and gamepad:
assumed to pass, not tested.

## Graphify

Framework index is at 44dce83, older than `main`, and does not know `timeSystems`, `debugLines` or `storeOf`
("unresolved symbol"). It gave `createTouchState` one caller (`start.ts` `begin`, L160), which matches. Every other
caller below comes from a text search of f1c85bc.

## Criteria

| # | Criterion | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Changes kept with tick, before, after; newest first; last 20; same value is no change | PASS | `core` `changes.test.ts`, 2 tests |
| 2 | `timed` gives back its work's value; keeps its time only with a clock | PASS | `changes.test.ts`, third test |
| 3 | `worstMs` is the longest frame after warm-up, 0 before | PASS | `2d` `frame-count.test.ts` |
| 4 | Debug lines show the worst frame and each named timer; change row and before/after | PASS | `shell` `debug.test.ts` |
| 5 | Journey: 20 rows after 30 ticks, newest `ticksLeft`, before is one more than after | PASS | `page.spec.ts:576`, and by hand |
| 6 | Journey: `timer count down` after the systems' times | PASS | `things.spec.ts:213`, and by hand |
| 7 | Journey: no touch controls without `?touch`; with it they show and a key does not hide them | PASS | `page.spec.ts:610`, and by hand |
| 8 | By hand: the mouse on the stick walks, a key walks on, controls stay; a picked row shows before and after | PASS | "Walk" |
| 9 | CI green and the preview plays | preview PASS; CI waits on the shell split | see "Not findings" |

## Findings

### 1. `## Reaches` leaves out a caller of `frameStats`

- UNIT: the pull request body, `## Reaches`.
- TAG: Important.
- REQUIREMENT: `REVIEW.md` Order 2: every changed exported symbol's callers are listed; a caller left out is Important.
- REASON: `frameStats()` now also returns `worstMs`, and one of its callers is not in the list.
- EVIDENCE: `packages/2d/src/features/run/run.ts:48` spreads `frameStats()` into the page's `stats()` for a game run
  with no shell (`{ ticks, ...frameStats(), renderer }`). The body lists only `start.ts`, `api.ts` and
  `FrameCounter.svelte`. `tools` `smooth` reads that `stats()` (`packages/tools/src/features/commands/smooth.ts`).
- EXPECTED: the caller is listed with its tests (`packages/2d/tests/features/run/run.spec.ts`,
  `packages/tools/tests/features/commands/smooth.spec.ts`), with a word on why one more field does not change them.
- FIX: add that line to `## Reaches` in the body. No file changes. Both specs ran green in CI on f1c85bc, so nothing
  else is asked.

### 2. The merge of `main` carries no `Checked:` line

- UNIT: commit f1c85bc, "Merge remote-tracking branch 'origin/main' into claude/project-thread-ntulaq".
- TAG: Important.
- REQUIREMENT: `CLAUDE.md`, "Every commit carries a `Checked:` line naming what ran, or `Checked: none (<reason>)`".
- REASON: the commit message is the subject alone, and the body still says "Checked at be67f08", the commit before.
- EVIDENCE: `git log --format=%B -1 f1c85bc`. Other merges of `main` on `main` carry one (22e525f, 8e8ebb0).
- EXPECTED: what ran on the merged code is written down.
- FIX: history is not rewritten. The branch's next commit (the merge of the shell split) carries a `Checked:` line
  for the code as merged, and the body's "Checked" names that commit. Nothing ran red here on f1c85bc but the budget.

### 3. A value that changes every tick fills the whole list

- UNIT: `packages/core/src/features/game/changes.ts`.
- TAG: Nit (a note for the owner; the request, "the last 20 state changes", is met as written).
- REASON: in the test game all 20 rows are `ticksLeft`, so a change to `score` is gone a third of a second later.
- EVIDENCE: preview, Changes tab in play: rows `tick 359  ticksLeft` down to `tick 340  ticksLeft`, nothing else.
- EXPECTED: a person can still find the last change to the score while a timer runs.
- FIX: an idea for later, the owner's call: fold repeats of one key into one row with a count.

### 4. Rows keep the live value, not a copy

- UNIT: `packages/core/src/features/game/changes.ts:22-26`.
- TAG: Nit.
- REASON: `before` and `after` hold the store's own arrays and objects, and the window turns them into text each
  frame. A game that later changes such a value in place (`state.game.bag.push(…)`) changes what an old row says.
- EVIDENCE: by reading; not run.
- EXPECTED: a row shows the value as it was when it changed.
- FIX: keep the text already made for the comparison, or a `structuredClone`, in `changes.ts` only.

### 5. The Changes tab does not say what it cannot see

- UNIT: `packages/shell/src/features/debug/debug.ts`, Changes tab.
- TAG: Nit (the body names the limit).
- REASON: a value written in place (`state.game.seconds = …`, which the HUD supports, C4) never gets a row, and
  nothing in the window says so. The test game's `seconds` is one.
- EXPECTED: one plain line under the list, such as "Only changes made with setKey show here".
- FIX: one `ImGui.Text` line in `debug.ts`, when that file is next touched.

### 6. The worst frame counts time away from the page, and never starts again

- UNIT: `packages/2d/src/features/frame-count/frame-count.ts:46`.
- TAG: Nit.
- REASON: the first frame after the tab was hidden is as long as the time away, so "worst frame" would read that
  until a reload. `lowest` has the same habit by design (the "a stall is counted" test).
- EVIDENCE: by reading; not run.
- FIX: none asked now. If it annoys, start again when the page comes back, in `frame-count.ts` with its test.

### 7. No test puts the mouse on the stick

- UNIT: `packages/shell/tests/journeys/page.spec.ts:610`.
- TAG: Nit.
- REASON: the point of `?touch` is to play by touch controls at a computer; the journey checks only that they show.
  Criterion 8 covers it by hand, and it worked here too.
- FIX: when the file is next touched, hold the mouse on the stick and expect the square to move.

## Not findings

- **Shell line budget, 5333 of 5300.** Expected: the owner asked for the shell to be split instead of a bigger budget
  (15:39 UTC), and this pull request rebases onto that split before it merges. `budgets`, `test` and `gate` fail in
  CI for this reason only. A rebase onto the split is not a clean merge of `main`, so it needs a recheck.
- The debug window sits over the Stars chip and the no-graphics-card note at the top left. It did before this change.

## Walk

Preview `https://pr-113-automata-framework-preview.ruken-beta.workers.dev`, Chromium, 1280×720, a fresh profile,
no page errors in any run.

| Step | Result | Evidence |
| --- | --- | --- |
| `?debug`: pick the language, "OK, let's play", Enter to play | PASS | window shows, tabs Now and Changes |
| Now tab, read twice 3 seconds apart | PASS | `fps 60 (lowest 56, worst frame 52 ms)`; tick 237 then 360; `timer count down 0.00 ms` then `0.10 ms`, last line |
| Hold still and Step one tick sit above the lines | PASS | screenshot: both buttons under the tabs |
| Click Changes | PASS | 20 rows, newest `tick 359  ticksLeft` |
| Click the newest row | PASS | `before 1`, `after 0`; the same 2 seconds later |
| Click the fourth row | PASS | `before 4`, `after 3`, row lit |
| Back to Now | PASS | lines show again |
| No switch: mouse to New game, play | PASS | no touch controls |
| `?touch`: mouse to New game, play | PASS | stick (104×104 at 140,510) and Jump (80×80 at 1061,536) show; nothing overlaps them |
| Hold the mouse on the stick, dragged right | PASS | screenshots: the square is about 275 px further right after 0.7 s |
| Hold the down arrow | PASS | screenshots: the square is about 180 px lower after 0.5 s; the controls stay |
| `?touch&debug` together | PASS | both show; the stick still walks the square |

## Rules

Commits: McThayDT on all three, no co-author lines; 3d33eff and be67f08 carry a `Checked:` line, the merge does not
(finding 2). Body ends "Requested by
**McThayDT**". Changed tests are named in the body, none loosened. Feature map: three new rows, each names a test
that is in its file (`tests/feature-map.test.ts` passes). No live-state file in the diff. The new words ("Now",
"Changes", "No changes yet", "before", "after", "worst frame") are plain.
