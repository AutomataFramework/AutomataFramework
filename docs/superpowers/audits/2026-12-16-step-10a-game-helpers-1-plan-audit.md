410604e PASS

- Task: plan audit 1 of `specs/2026-12-16-step-10a-game-helpers-design.md`; rechecks at 43264aa, 3a629d7 and 410604e (PR #227).
- Last commit: this audit file's third recheck, on branch `claude/project-thread-qzqyhi`.
- Next step: none; the planner cherry-picks this file.
- Open decisions: none.

## Recheck at 410604e

Old line 1: `3a629d7 FAIL: 1 important`. Read only the fix diff `git diff 3a629d7 410604e` (the spec alone),
2026-12-16T03:27Z.

- **R2-I1 (a), closed.** `nextLit(lit, counts, wasPressed('next'), heldTicks('next'))`: the down tick (where
  `wasPressed` is true and `heldTicks` 0, criterion 6 unchanged) gives the next one, the one tick `heldTicks` equals
  `nextHoldTicks` gives the jump, every other tick gives `lit` back. Unit cases on the down, held (before and after
  the hold), up and untouched ticks are in criterion 10b.
- **R2-I1 (b), closed.** Each press a tap sends is `next` down one tick and up the next, so each is its own press to
  `wasPressed` and none reaches `nextHoldTicks`; criterion 10a's case "the seventh of seven, the finger down 60
  ticks: six presses, an up tick between each, never a jump" proves it.
- **R2-I1 (c), closed.** The shell no longer counts ahead: after each press it reads the newest list; it stops when
  the tapped hint (same `label`, `at`, `thing`) is lit, ends the tap with nothing sent when that hint left the list or
  after as many presses as the list is long, and sends `use` only on a tick whose newest list shows it lit. Unit cases:
  hint gone (no `use`), hint moved (`use` only once lit), never lit (stops after the list's length).
- Nothing else in the spec changed. Round 1's I1 still holds: every press goes through the same input a key does,
  so a play's inputs and hash do not depend on the box.

## Recheck at 3a629d7

Old line 1: `43264aa PASS`. Read only what changed in the spec since 43264aa (`git diff 43264aa 3a629d7`: commits
53fd14a, 19d179a, e9e5c50, 3a629d7; the merges of `main` bring no change to this spec), with the Hints section,
criteria 9 to 11, the parts table, T5, "Calls made in writing", the queue rows 10a, 10a-g, 10a-u, 10c and Pre-11, and
the owner-rules lines of 02:43 to 03:22 UTC. 2026-12-16T03:24Z.

What holds: D1 is answered on the 03:22 UTC card and every owner line from 02:43 to 03:22 UTC is carried into the
Hints section and criteria 10 to 10b (touch first, Use and Next, the bar beside a full set of game buttons, Tap Next
hold Next, 10c first). Round 1's I1 still holds (the bar gates no press; a tap is ordinary `next` and `use` presses
through the same input, and a touch round replays in another box to the same hash), and round 1's I2 still holds
(one 48 px row by the thumb, slid clear of the touch set in 10c's safe box, the least one action and "...", the same
fallback, a `place.ts` test). S10a-1 waits on 10c's Framework unit in the units table, row 10a and the opening.
Names are full words; `nextLit`, `nextHoldTicks`, `use`, `next` have no 3D twin.

### R2-I1. A tap's `next` presses and `nextLit` cannot work as written

UNIT: "Hints" (Tap Next, hold Next; A tap is the same two controls), `nextLit`, criteria 6, 10a and 10b. TAG:
Important.
REQUIREMENT: the spec fixes what the parts read from each other so S10a-1a and S10a-1b build from its words;
criterion 10a's tap test ("the third of seven, one on the next group, '...'"); criterion 10b's hold from a first,
middle and last action.
REASON: three gaps in one contract.
(a) `nextLit(lit, counts, heldTicks('next'))` gets only `heldTicks`, which criterion 6 makes 0 both while `next` is
up and on the tick it goes down, so `nextLit` cannot tell a fresh press (move one) from no press (stay).
(b) "A tap ... presses `next` once a tick until that button is the lit one": `next` down on tick after tick is one
held press, not several (`wasPressed` is true only on the first tick, `game.ts` 126-127), and past `nextHoldTicks`
(24) it becomes the jump. Each press needs a tick with `next` up between, and a tap that needs many steps (up to 31
with the 32-hint cap) must never read as a hold.
(c) The shell counts the presses from the list it was handed, but the game can change what is in reach (the player
walks, the list reorders, `lit` resets to 0) before the presses are done; the spec does not say what the shell does
then, so the final `use` can land on an action the player did not tap.
EVIDENCE: spec lines 73 and 163 (Held, criterion 6) against the Hints paragraph "Tap Next, hold Next"; `setInputs`,
`wasPressed` in `packages/core/src/features/game/game.ts` 109-127.
EXPECTED: `nextLit` reads what it needs to tell a new press from a held one (for example `wasPressed('next')` beside
`heldTicks('next')`, or `heldTicks` 1 on the down tick with criterion 6 changed to match); the tap sends each `next`
as a press and a let-go (one press every two ticks), so it can never reach `nextHoldTicks`; before `use` the shell
checks, on the newest list, that the tapped hint is the lit one, and stops without `use` if it is not.
FIX: the Hints paragraphs and criteria 6, 10a and 10b only, with unit cases: a tap of seven steps never jumps; a list
that changes mid-tap sends no `use`; `nextLit` on the down tick, a held tick and an up tick. Files: the spec only.

### R2-N1. Owner-rules line 02:05 UTC rewritten (Nit)

The diff of `owner-rules.md` rewrites the existing 2026-12-16 02:05 UTC line (it now speaks of step 10's build and its
spec). The file keeps one dated line per instruction as given; a later reading belongs in a new line or in the spec,
not in an edit of the old one. It came in through a merge of `main` (step 10's work), so it is not this spec's
change; noted for the coordinator.

## Recheck at 43264aa

Old line 1: `2991d70 FAIL: 2 important`. Read only the fix diff `git diff 2991d70 43264aa` (spec and `queue.md`),
2026-12-16T02:40Z. The head the planner pushed, 047460a, is 43264aa plus the cherry-pick of this audit file alone.

- **I1, closed.** New paragraph "Who reads which press" under Hints: the list never gates a press; list actions,
  `more` and `switch` are ordinary recorded controls; the game acts whether its row shows or not and reads `switch`;
  only the shell reads `more`, so a play's inputs and hash do not depend on the box. Criterion 10a's old sentence
  ("a row not showing does nothing") is gone, with no leftover saying otherwise (searched), and it names the test: an
  off-page key does the action, and a replay in the 212 px box and the computer's box ends on the same hash. The call
  and its reason are under "Calls made in writing".
- **I2, closed.** Criterion 10a now gives the least (name row carrying Switch, one action row, "More"; 3 by 44 px
  under the HUD's top row fits in 212 px), the place on touch (bottom edge, sliding left until 8 px clear of the touch
  controls at their kept or first places), and what gives way (bottom right, the covered touch buttons hidden and
  taking no touch while the list shows), with a `place.ts` unit test over no controls, one, two and four buttons in
  the short, sideways and upright boxes and controls spread along the bottom. `"touch": false` keeps list actions,
  `more` and `switch` from getting a second touch button; ownership is split cleanly (the field in `input/controls.ts`
  to part a's T1, the `touchActions` line to part b, `layout.ts` to part c after b reports).
- **N1, N2, N3, fixed**: queue row 10a and Self-review say D1 answered; criterion 15 and T10 put the 60-a-second guard
  in `tests/clamps.test.ts`; the `Math.hypot` note is under "Calls made in writing".
- **N4, new (Nit).** With the short box's first places (`layout.ts` `places.short`: stick near x 96 px, buttons near
  x 201, 301, 435 and 570 px), the gaps along the bottom are narrower than a list row with a word and Switch, so on a
  sideways small phone the list will usually take the fallback and hide the touch buttons under it while a thing is
  in reach. That is defined and testable, so it does not block; the walk (10a-w) and the screens page should show
  it so the owner sees it in play.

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

Round 1: 2991d70 FAIL: 2 important (I1, I2). Recheck: 43264aa PASS (see "Recheck at 43264aa"). Second recheck,
after the redesign: 3a629d7 FAIL: 1 important (R2-I1, see "Recheck at 3a629d7"). Third recheck: 410604e PASS
(see "Recheck at 410604e").
