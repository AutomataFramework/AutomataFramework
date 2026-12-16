4105dff PASS

- Task: Gauntlet critic C, step 10a part c (the refactor onto the helpers), criteria 14 to 19, round 2 (the last).
- Last commit judged: 4105dff (slice branch `claude/project-thread-bni398`); round 1 judged ab1e0cd.
- Next step: none for this critic; part c goes on to the one review.
- Open decisions: none for the owner.

# Round 2 (recheck of the fixes only), 4105dff

- I1 fixed. `tests/clamps.test.ts` now finds a clamp by brackets over each file's whole text (`clampLines`) and names
  its first line; its finder test holds the wrapped form. Planted again in `speed/speed.ts`: the wrapped clamp from
  round 1 fails the test, naming line 24. The comment skip (`//`, `*`, `/*` at a line's start) was tried as a hiding
  place: a clamp on a continuation line starting `* Math.min(...)` is skipped, but `bun fmt` rewrites that line (it
  puts operators at a line's end, even on a 120-column overflow, tried), and `pnpm lint` runs `bun fmt --check`, so
  formatted code cannot start a clamp there. All three formatted plants failed the test. No hole left that lint lets in.
- I2 fixed. `film/film.ts` lines 87 and 129 read `ticksPerSecond`; `written` knows `:\s*60\b` (finder test line
  `frameRate: 60`); `settings.ts` `music: 60` is on the written list with its reason. `git grep "\b60\b"` of the `src`
  folders shows only comments, `timers.ts`, the written list, `numbers.ts`'s `ticksFromSeconds(60)` and CSS (an
  opacity and a flex share).
- N1 pinned: `places.test.ts` and `floating.test.ts` each hold a box smaller than the control, named "a choice".
- N2 fixed: `hand-clock.ts` skips a wait called off earlier in the same run; `hand-clock.test.ts` holds it.
- N3 and N5 are in #242's body ("What a player can notice": starter stop, keys kept in play, `Math.hypot` last bit;
  "Changed checks, named"; the viewer's `m:ss` under "Leftovers").
- Ran at 4105dff: `bun test --isolate` on clamps, hand clock, touch places and controls, flow, parts, saves screen,
  film: 102 pass, 0 fail. `pnpm lint` clean; `pnpm knip` clean (round 1's N4 is gone).
- Criterion 19 by CI at 4105dff (the newest head with a finished run): all 10 browser pieces, `browser-all` and
  `gate` succeeded; lint, typecheck, test, build, budgets, rules green. (f12eff5 had 5 pass, 5 cancelled; earlier
  heads were cancelled.) Every existing journey passes on the three profiles.

Verdict: 4105dff PASS, 0 important.

# Round 1, ab1e0cd: FAIL, 2 important

- Task: Gauntlet critic C, step 10a part c (the refactor onto the helpers), criteria 14 to 19, round 1.
- Last commit judged: ab1e0cd (slice branch `claude/project-thread-bni398`); c6cf8c3 (old-flow.ts trimmed) read too.

# Step 10a, part c critic (Opus 5.5, medium), round 1

Judged: Framework `claude/project-thread-bni398` at ab1e0cd, against the spec's criteria 14 to 19 (main 368d61b).
Graphify (index de83a0f, before 10c): `createFlow` callers are `begin()` in `start/start.ts` and `flow.test.ts`;
moved 10c files were read directly.

## What ran (all at ab1e0cd unless named)

- `bun test --isolate` (whole repo): 1,425 pass, 0 fail.
- `pnpm lint` (oxlint + fmt): clean locally. CI `lint` is red at ab1e0cd and c6cf8c3 on `pnpm knip` (see N4).
- Byte compare: `git diff 368d61b:packages/shell/src/features/flow/flow.ts ab1e0cd:.../tests/features/flow/old-flow.ts`
  differs only in the import path. At c6cf8c3 `createFlow` and `plays` are still byte-equal less the import;
  `nextEpisodeName` and `flowProblems` are dropped (not part of `createFlow`).
- Flow broken on purpose, twice, `flow-same.test.ts` run each time:
  - `go` always pushes (no `popTo`): 4 of 4 tests fail (depth and place differ).
  - `back` refused when the stack holds 2: 4 of 4 fail. Both restored with `git checkout`.
- Clamp test against a clamp added by hand in `speed/speed.ts`: on one line it fails, naming the line (good); the same
  clamp wrapped over lines passes (I1).
- Diff of goldens, pictures and existing journeys against main: no `tests/golden/` folder exists in the repo; no
  picture changed; no existing `*.spec.ts` changed (the three journeys in the diff are new).
- CI at ab1e0cd: test, typecheck, build, budgets green; browser pieces cancelled (superseded). At c6cf8c3 the
  browser pieces were still running when this was written, so "every existing journey passes at the three sizes"
  (criterion 19) is not yet decided by CI. Builder C reports small-phone 456 and computer 426 passed locally.

## Important

### I1. The root clamp test (criterion 14) is fooled by a clamp the formatter wraps

- Wrong: `tests/clamps.test.ts` reads one line at a time (`written(line)`), so a `Math.min(` whose `Math.max(` is on a
  later line is never seen. The formatter wraps any call over 120 columns that way, and long clamps (named ends) are
  exactly the ones that wrap.
- Evidence: added to `packages/shell/src/features/speed/speed.ts`:
  ```ts
  export const handClamp = (value: number, lowestAllowed: number): number =>
    Math.min(
      1,
      Math.max(lowestAllowed, value),
    )
  ```
  `bun test --isolate tests/clamps.test.ts`: 3 pass, 0 fail. The same clamp on one line fails as it should.
  (`grep -Pzo` over `packages/*/src` today finds no wrapped clamp, so the code meets 14; the guard does not.)
- Expected: the test fails on that file and names it.
- Fix (bounded, test file only): run the clamp pattern on each file's whole text (`[^;]*` then spans lines), give the
  line of the match's start (`text.slice(0, index).split('\n').length`), keep the one-line finder for the other kinds,
  and add the wrapped form above to the finder's own test. The `notOne` list keeps working by matching the start line.

### I2. A 60-a-second number is still written by hand: `film/film.ts` `frameRate: 60` (criterion 15)

- Wrong: criterion 15 says no other 60-a-second number is written in `packages/*/src`. `film.ts` writes the video's
  frame rate, which is one frame a tick (its own comment, line 35: "one frame a tick at 60 a second"), as `60` twice:
  line 87 `output.addVideoTrack(video, { frameRate: 60 })` and line 129 `frameRate: 60`. The same file was touched in
  this slice (`secondsFromTicks`), and `film/plan.ts` beside it was moved to `ticksPerSecond`, so these two were missed.
  The finder misses them because it knows `= 60`, `/ 60`, `* 60` and `60 *`, not `: 60`.
- Evidence: `grep -rn -E "\b60\b" packages/*/src` at ab1e0cd lists `film.ts:87` and `film.ts:129`; the clamp test
  passes with them in.
- Expected: both read `ticksPerSecond`, and the root test fails on a step rate written as `: 60`.
- Fix (bounded): `frameRate: ticksPerSecond` in both lines (import from core); add `:\s*60\b` to `written`'s step-rate
  pattern with a finder test line; put `settings/settings.ts`'s `music: 60` (a volume) on the written list with that
  reason. Rerun `tests/clamps.test.ts` and the film unit tests; a video's frames are unchanged (60 is 60).

## Minor / notes (not blocking)

- N1. Narrow box, the five-question item (2): `touch-places/places.ts` `drawnBox` and `touch-controls/floating.ts`
  `stickPlace` changed `Math.min(length - half, Math.max(half, at))` to `clamp(at, half, length - half)`. They differ
  only when `half > length - half`, that is a box narrower or shorter than the control: the old one gave
  `length - half` (the control hugs the bottom or right edge it is measured from), the new one gives `half` (it hugs the
  top or left, and hangs off the far side). The biggest control is the stick at size 1.5, 156 px; the smallest box the
  spec names is 212 px, and `safeBox` measures the real box at start, so no supported box reaches it; only a box not
  yet laid out (0 by 0) does, where nothing is seen either way. Not a visible change today. If kept, pin it with one
  unit test of a 100 px box so the next change is a choice, not an accident. `debug-frame/place.ts` got this right
  (`Math.max(0, ...)` as the top end), so it is unchanged.
- N2. Item (3): `parts.test.ts` lost its own fake clock and `pass` became `run`; every number and every `expect` is the
  same (diff read line by line), and `timed.test.ts` and `sign.test.ts` only moved to the shared `tests/lib/hand-clock.ts`.
  One gap in the shared clock: `to()` takes a snapshot of the due waits, so a wait called off by an earlier wait in the
  same run still fires (the old `parts` clock iterated its Map and skipped it). No test hits it today. Fix: skip a due
  wait that is no longer in `waits` before firing it.
- N3. Items (1) and (4), named behaviour changes, are sound but must be in the body's intended-differences list
  (criterion 19), with Math.hypot moving to a square root (plan audit N3):
  - the starter's square now stops on the finger (`moveToward2D`) instead of stepping up to 3 px past and back; its
    test (`starter.test.ts`, ticks 60 and 61 both at 92, 52) fails on the old code by design;
  - in play, a key bound to the game is `preventDefault`ed (`input/read.ts`, `inPlay`), so Tab as `next` keeps focus,
    and arrows and Space no longer scroll the page around an embedded game. Five unit tests in `keep-keys.test.ts`
    cover modifiers, screens and a remap. Not checked: typing in the `?debug` window during play with a bound letter.
  The body today says "Nothing a player sees changes" and lists no touched existing tests. Owed at the rewrite:
  `timed.test.ts`, `parts.test.ts`, `sign.test.ts` (shared hand clock, `pass` to `run`), `controls.test.ts` and
  `starter.test.ts` (a test added each), `tests/scripts/check-line-budgets.test.ts` (51 rows), both
  `architecture.test.ts`, `packages/shell/tests/parts.ts`, `playwright.config.ts`.
- N4. CI `lint` fails on `knip`. At ab1e0cd part c's own share was `old-flow.ts`'s unused `nextEpisodeName` and
  `flowProblems`; c6cf8c3 fixed that (local `pnpm knip` at c6cf8c3). Still failing there, part b's: `hintKey`
  (`hint-list/tap.ts:7`), `nextHeight` (`hint-place/place.ts:11`), type `Thing` (`hint-list/things.ts:6`).
- N5. Item (5): `replay/viewer.ts` keeps its own `m:ss` on purpose, rightly: it rounds to the nearest second
  (`Math.round(secondsFromTicks)`), `timeWords` rounds down, so a round of 64.5 s would read 1:05 on the bar today and
  1:04 after a swap, a change a player sees. It is on the written list with its reason. Fine as is.
- N6. Criterion 17 read by hand as well as by the test: `go` with `popTo` then `push` keeps a state in the stack at most
  once, the old `stack` (without `at`) equals the new stack less its top, `depth` slices the top off, and `pop` refuses
  the last state exactly as the old `stack.length === 0` did. The machine's states are every name the flow says
  (`namesIn`), so a link to a missing state still goes there, as before. Only a state or event named like an
  `Object.prototype` key (`toString`) would now throw where it once wandered; no caller sends one (`flow.to` is called
  only with `'menu'`).
- N7. Criteria 16 and 18 hold: every site listed (core `input/read.ts`; shell `floating.ts`, `nearest.ts`, `push.ts`,
  `dropped.ts`, `device.ts`, `debug-frame/place.ts`; 2d `shapes.ts`; starter `rules.ts`; test game `game.ts`) uses
  `length2D` or `distance2D`; the starter also uses `moveToward2D` and `clamp`. Pop-ups, timed screens and the saving
  sign take the one `Clock` from `parts/clock.ts`, and their tests pass on the one hand clock.

## Verdict

ab1e0cd FAIL: 2 important (I1 the clamp guard misses a wrapped clamp; I2 `frameRate: 60` twice in `film.ts`).
Both fixes are small and stay inside part c's files plus `tests/clamps.test.ts`.
