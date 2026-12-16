0ad6504 PASS

# Step 10a, part a (core's helpers), Gauntlet critic A, rounds 1 and 2

- Task: judge part S10a-1a (criteria 1 to 8, 9's unit half, 21's core half); round 2 rechecks the fixes at 0ad6504
  (branch claude/project-thread-bni398).
- Last commit: 0ad6504 (judged); this file only, on claude/project-thread-ws85su.
- Next step: none for part a. I2 (playwright.config.ts, builder B's) stays open for critic B and the one review.
- Open decisions: none.

## Round 2, at 0ad6504 (the fixes only; the lead's last round)

Read: `git diff 8c41bd2 0ad6504 -- packages/core` (one commit of part a's, 0ad6504; 0fae2e2 and 723c9dc are part
c's and were not judged here).

| Check | Result |
| --- | --- |
| `bun test --isolate packages/core`, the hash test, the critic's `/tmp/critic-a/fool.test.ts` | 370 pass, 0 fail; both round 1 hint cases now pass; hash still `40dda4d169e37b4e` |
| The new tests against the old code (8c41bd2's `hints.ts` and `README.md` put back by hand, then restored) | 3 fail as they should: the held feed gives open, kick three times; the empty newest tick hands over the old list; the README test catches `place` changed in place |
| `pnpm typecheck` | clean (502 files) |
| `oxlint --deny-warnings packages/core`, `bun fmt --check packages/core` | clean, 110 files formatted |
| Budgets | core/helpers 301 of 450, core/rest 2534 of 2600 (pass); shell/start 844 of 700 still fails (part b) |
| `node-only`, `dimension-names`, core `architecture` | pass |

- **I1: fixed.** `hint` keys the list on `own.presses`, which `setInputs` makes new each tick, and `takeHints`
  hands over `[]` when the list is not the newest tick's. Two tests pin both cases and fail on the old code.
- **I3: fixed.** The vector use writes `state.store.setKey('place', moveToward2D(state.game.place, chest, 2))`, the
  text says to give `into` only a vector the caller owns, and `readme.test.ts` now fails when a use changes the old
  state in place.
- **M1 to M4: fixed.** The loop sentence names where it loops (tested, including a loop the first state only leads
  into); the hint use reads `ticksPerSecond`; the source guard reads `game/random.ts`; Numbers and Dice say they
  have no pattern of their own.
- **I2: open, not part a's (lead's call).** `helpers-agree.spec.ts` still runs on `small-phone` only. Criterion 7's
  WebKit half is unproven until builder B's `playwright.config.ts` lines land and CI's `phone-webkit` run is green;
  critic B and the one review check it with `--list` on `computer` and `phone-webkit`.
- M5 (part b's stale `3xybhd` live file) is the lead's.

Part a passes criteria 1 to 6 and 8, 9's unit half and 21's core half at 0ad6504; criterion 7 passes in Bun and
Chromium, with WebKit open as I2.

## Round 1, at 8c41bd2: "8c41bd2 FAIL: 3 important"

Critic: Opus 5.5, medium, read-only. Read: CLAUDE.md, the briefs (`/mnt/project-files/step-10a-build/briefs.md`),
the spec `docs/superpowers/specs/2026-12-16-step-10a-game-helpers-design.md` ("The helpers", criteria 1 to 9 and 21,
"Global constraints", "Review focus"), core's `State` docs in `game/game.ts`, and the diff 368d61b..8c41bd2 of
`packages/core` and the test game's helper script. Graphify (index at de83a0f, before the slice): `createFeed` is
called by the shell's `startGame` (start.ts L109) and 2d's `run` (run.ts L42), so a fed run drives a live, drawn game.

## What ran, at 8c41bd2

| Check | Result |
| --- | --- |
| `bun test --isolate packages/core` | 361 pass, 0 fail |
| `bun test --isolate packages/shell/tests/helpers-agree.test.ts` | 1 pass (hash `40dda4d169e37b4e`, twice in one process) |
| `helpers-agree.spec.ts`, `--project=small-phone` (Chromium) | 1 pass: Chromium agrees with Bun |
| `--project=computer --project=phone-webkit helpers-agree.spec.ts --list` | **0 tests found** (I2) |
| `tests/node-only.test.ts`, `tests/dimension-names.test.ts`, core `architecture.test.ts` | pass |
| `pnpm typecheck` | clean (500 files, svelte-check 0 errors) |
| `bun scripts/check-line-budgets.ts` | core/helpers 296 of 450, core/rest 2534 of 2600 (pass); **shell/start 844 of 700 fails** (part b's `action-hints/place.ts`, not part a) |
| `pnpm lint` | **fails** on part b's `place.ts` and `place.test.ts` formatting, not part a |
| shell `architecture.test.ts` | **fails**: `action-hints` not in the layer list (part b) |
| Search of the new helper folders and `random.ts` for clocks, `Math.random`, trig, `**`, `Math.hypot` | none outside comments |
| Five mutations by hand (clamp's top end, `timerShare` without its clamp, `update` innermost first, `randomPick` skipping the draw on an empty list, `moveToward2D` `<=` to `<`) | the first four each turn a test red; the fifth is the same number in practice (a step of exactly the distance lands on `to` either way). Restored. |
| Critic's own Node game (`/tmp/critic-a/fool.test.ts`): two machines on one thing (moves with parents and `handle`, holds), a cooldown timer, dice, hints and `nextLit`; saved half way with two states stacked and the timer running, loaded, played on to tick 400; replayed | same `hashState` as the straight play; `replayPlay(...).same` true |
| Same file: dice draw once (`randomInteger(3, 3)`, an empty `randomPick`, `chance` 0 and 1); unknown names refused before the stack changes; a loop throws; `heldTicks` press, hold, let go, press again, two players | all pass |
| Same file: hints under a held feed, and a newest tick that asks nothing | **both fail** (I1) |

## Important

**I1. The hint list is not "the newest tick's" (criterion 9's unit half).** `hint` starts a new list when
`list.tick !== own.now`, the inputs object. (a) The feed (`input/feed.ts`, used by `startGame` and `run`) hands the
same inputs object to every tick of a held or fed run, so the list grows across ticks. Evidence: a game asking one
hint a tick, three ticks fed by `feed.hold(...)`, then `takeHints()` gives **3** hints, expected 1. The bar would draw
the same button three times (up to 32), and a tap's "after as many presses as the list is long" is wrong. (b) A list
a tick asked is still handed over after a later tick asked nothing: hint on tick 1, walk away on tick 2, take after
both: gives tick 1's `open`, expected `[]`. With two ticks in one frame the button outlives the walk by a frame, and
a tap may send `use` on a tick whose "newest list" is old (spec, "A tap is the same two controls"). The unit test
says "the shell hands `step` a new one every tick", which the feed does not. Expected: one list per tick whatever the
inputs object, and an empty take when the newest tick asked nothing. Bounded fix (checked in a scratch copy,
`/tmp/critic-a/hints-fixed.ts`, both cases pass): key the list on `own.presses`, which `setInputs` makes new every
tick, and in `takeHints` hand over `[]` when the list's key is not the current one; add the two cases above as tests.

**I2. Criterion 7 runs in no WebKit and not on `computer` at this head.** `playwright.config.ts` gives
`helpers-agree.spec.ts` to `small-phone` only (the default match); `computer` and `phone-webkit` list it in neither
`testMatch`, and `--list` for them finds 0 tests. So "Chromium and WebKit agree" is shown for Chromium only and CI
would not show WebKit either. Expected: the journey runs on `computer` and `phone-webkit` and passes in CI. Bounded
fix: add `helpers-agree` to the `computer` list and to `phone-webkit`'s `{look,moves}` (the lead gave
`playwright.config.ts` to builder B for the slice); criterion 7 is met when CI's `phone-webkit` run of it is green.

**I3. The README's vector use writes the game's state past the store (criterion 21).** It shows
`moveToward2D(state.game.place, chest, 2, state.game.place)`. Core's own `State.game` doc says to write through the
store (`state.store.setKey(...)`) so listeners such as the HUD hear it, and the owner's state split says the same;
an `into` of `state.game.place` changes the store's object in place, unheard, and shares it with earlier values. A
newcomer or an agent copies the README. Expected: the use writes through the store. Bounded fix:
`state.store.setKey('place', moveToward2D(state.game.place, chest, 2))`, and say `into` is for a vector the caller
owns (a local, a trait's own field).

## Minor

- M1. A loop not through the first state is reported against it: `{ a: { parent: 'b' }, b: { parent: 'c' },
  c: { parent: 'b' } }` throws `The state "a" is its own parent (a, b, c, b)`; `b` is the one in the loop. Say "the
  parents of "a" loop at "b"".
- M2. The README's hint use writes `heldTicks('use') / 60`: use `ticksPerSecond`, the one step rate (criterion 15's
  rule, shown to newcomers).
- M3. The source guard in `eases.test.ts` reads `maths`, `timers`, `state-machine` and `hints` but not
  `game/random.ts`, where the dice live; a `Math.random` there would pass it. Add the file.
- M4. The README's Numbers and Dice sections name no pattern (criterion 21: each "names its pattern"); "none: plain
  sums" is enough. Several uses run 2, 3 or 5 lines, not four; fine as long as the lead accepts "short".
- M5. A live-state file of part b's for the abandoned branch, `docs/superpowers/live/claude-project-thread-3xybhd-S10a-1b.md`,
  is on the slice branch. Not part a's; for the lead.

## Builder A's calls

- Hint keeps only the newest tick's list: agreed as the rule; the code does not keep it (I1).
- The test switch is the test game's own global (`?helpers` sets `globalThis.helpersHash`), not a line in shell
  `api.ts`: agreed. It keeps test-only code out of the shell's source (separation of concerns); the spec's words "its
  line in the test API" are met in spirit. For the owner list.
- Dice on an empty list still draws once: agreed; it is criterion 5's one-draw rule, and the critic's test confirms it.
- T2's tests were written first but first run with the code in: the build rule wants them seen red. The four
  mutations above turn them red, so they do fail by themselves; noted, not a finding.

## Passes

Criteria 1 to 6 and 8 pass as written, with the critic's own save, load and replay game agreeing. Criterion 7 passes
in Bun and Chromium; WebKit is unrun (I2). Criterion 9's unit half fails on I1. Criterion 21's core half fails on I3.
Lane 2; the line budgets of core hold. No helper reads a clock, `Math.random`, trig or `Math.hypot`; every dice call
draws once; the machine keeps nothing but a cache of parent chains, derived from the definitions, never the stack.
