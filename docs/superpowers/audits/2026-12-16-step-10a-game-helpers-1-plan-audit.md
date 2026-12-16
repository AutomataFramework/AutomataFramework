2991d70 FAIL: 2 important

- Task: plan audit 1 of `specs/2026-12-16-step-10a-game-helpers-design.md` (with its queue rows and owner-rules lines), commit 2991d70.
- Last commit: this audit file, on branch `claude/project-thread-qzqyhi`.
- Next step: recheck only the fix when the planner pushes it.
- Open decisions: none.

# Plan audit 1: step 10a game helpers

Auditor: Opus 5.5, medium, a fresh thread. Read at 2991d70 (branch `claude/project-thread-vexsnh`), 2026-12-16T02:34Z.
Read: the spec, the `queue.md` and `owner-rules.md` diff, `review` skill, `REVIEW.md`, and the code the spec names at
2991d70 (equal to `main` 1e54b02 for every file outside `docs/`). Graphify's index is at 1e54b02, so its answers stand;
the hand-written sums were found with file search (below).

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

## What was checked and holds

- Owner words: D1's four answers (02:16, 02:21, 02:23, 02:30 UTC) are in the spec, in `owner-rules.md` one dated line
  each, and in criteria 10a and 10b; the 02:28 UTC 3D answer is row `15-hint`. The mockup is the approved one.
- Line budgets: `bun scripts/check-line-budgets.ts` at 2991d70 gives exactly the spec's "Now" column (core/rest 2855,
  host 422, base 505, saves 346, pieces 322, flow 239, start 696, facade 241, navigate 449, root 343).
- Reaches, clamps: a search for `Math.min`/`Math.max` nested in `packages/**/src` and the template finds 25 files; every
  one is in "Reaches" or in criterion 14's written exceptions (`theme/corner.ts`, `live-card/MistakeCard.svelte`,
  `graphics/graphics.ts`). Lengths: every `Math.hypot` in `src`, the template and the test game is listed. Step rate:
  `input/loop.ts` `1000 / 60`, `input/controls.ts` `ticksPerSecond = 60`, `saves-screen/played.ts` `perSecond = 60`
  are the only three, as listed.
- Code facts the plan leans on: `setInputs` already keeps a press `age` per action (game.ts 109-119), so `heldTicks`
  is a read of it; `parts.ts` `Timer` and `flow/timed.ts` `Clock` are the two clock shapes; `createFlow` has
  `place`, `send`, `to`, `play`, `depth`, `handles`, and its `go` (slice to a seen target, else push) and `back` map
  onto `popTo`/`push`/`pop` with `at` on top of the machine's stack.
- Patterns, principles and names: State/Pushdown with hierarchy and concurrency (owner 05:41, 05:47 UTC), Update
  Method, Event Queue, Data Locality, Object Pool dropped with a reason; KISS/DRY/YAGNI/SOLID named; full words; every
  name with a 3D twin ends in `2D`. Models per role match Settings.
- Units, waits, lanes, the shared-branch rules, the slice end (10a-w, 10a-d, 10a-s, 10a-o, 10a-r2) and the Gauntlet
  blanks follow steps 5 to 9.

## Findings

### I1. Who stops an action whose row is not showing is not said

UNIT: criterion 10a, "The helpers" (Hints), part S10a-1b's `action-hints/`. TAG: Important.
REQUIREMENT: the brief fixes what the parts read from each other ("names are fixed here") so S10a-1b can start from
its words; criterion 10a: "a row not showing does nothing until it is turned to".
REASON: nothing in the contract makes that sentence true. A game reads its input with `isDown`/`takePress`
(`game/game.ts`), which see every recorded press whatever page the shell's list is on; the list's page lives only in
the shell, and `hint` gives the game no way to know it. The spec does not say whether the shell drops presses of
off-page rows before they are recorded, or whether the game must check, nor whether `more` is a game input that is
recorded (and seen by the game) or the shell's own key.
EVIDENCE: spec "Hints" and criterion 10a; `setInputs`/`takePress` in `packages/core/src/features/game/game.ts`
lines 109-137 take presses straight from `Inputs`.
EXPECTED: one written rule, with its test, e.g. "the shell drops a press of a list action whose row is not on the
current page before the tick's inputs are recorded (so replays agree); `more` is the shell's and never reaches the
game", or the reverse with the call the game reads.
FIX: one paragraph under "Hints" and one sentence in criterion 10a naming the rule and the test that proves it (a
press of an off-page row's key changes nothing in the state; a replay of it matches). Files: the spec only.

### I2. In the 212 px box on touch the list has no room for an action

UNIT: criteria 10a and 10b, the short box. TAG: Important.
REQUIREMENT: criterion 10a ("as many rows as fit under the HUD's top row", "where the game's own touch buttons sit
in that corner, the list sits just above them", rows 44 px under 300 px) and 10b ("Switch ... shown in every box,
also under 300 px, where it takes one row's room"); the edge case "the smallest phone" measures exactly this box.
REASON: in the 640 by 212 box the first touch button sits at y share 0.65 (`touch-controls/layout.ts` `places.short`)
with `buttonPx` 80, so its top is near y 98 px; under a HUD top row there is room for about one 44 px row above it.
With Switch taking a row, and "More" taking one when the list overflows, zero action rows can show, so the criterion
cannot be met as written and the builder would have to invent the fallback.
EVIDENCE: `packages/shell/src/features/touch-controls/layout.ts` lines 5-6 and 21-25 at 2991d70.
EXPECTED: the spec says the least the list shows (e.g. Switch, one action row and More) and what gives way in the
short box when that does not fit above the buttons (e.g. the list sits left of the buttons, or Switch folds into the
name row), measured by criterion 10's pixel check.
FIX: one sentence in criterion 10a (and 10b if Switch changes) giving the minimum and the short-box place; if it
changes what the approved mockup draws, a picture to the owner. Files: the spec (and the mockup if needed).

### N1. Status cells say D1 is still open (Nit)

Queue row 10a's status ends "owner card D1 (the mockup) open", and the spec's "Self-review" ends "Open: D1 only",
while D1 was answered at 02:30 UTC (the same commit says so in row 10a-u, the D1 table and `owner-rules.md`). Fix:
"D1 answered 2026-12-16 02:30 UTC" in both.

### N2. Criterion 15 has no check (Nit)

"No other 60-a-second number is written in `packages/*/src`" is a claim a program can hold, but no test is named for
it, unlike criterion 14. Fix: the root test of T10 (`tests/clamps.test.ts`) also fails on `1000 / 60` or a `= 60`
step rate outside `timers/timers.ts`.

### N3. `Math.hypot` to `Math.sqrt` can move a state's last bit (Nit)

The test game's `move` (`tests/fixtures/test-game/src/game.ts` line 120) and the starter's `rules.ts` feed the length
into positions kept in the state. `Math.sqrt(x * x + y * y)` and `Math.hypot` may differ in the last bit, so a Play
recorded before S10a-1 may not replay to the same hash after it, against "Not changed: ... its hash, saves and Play
files". No committed golden holds those hashes today (only `plays.test.ts` line 40, on a constant), so criterion 19
is not at risk; the pull request body should say so in one line.

## Verdict

2991d70 FAIL: 2 important (I1, I2). Both are spec-only fixes; the recheck reads only the fix diff.
