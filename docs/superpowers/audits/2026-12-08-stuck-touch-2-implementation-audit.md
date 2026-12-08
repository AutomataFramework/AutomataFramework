Current task: recheck of the fixes for Framework #147 (the stuck touch fix), round 2.
Last commit: 0948728 examined (the pull request's head); this file is the reviewer's only change (2026-12-08 15:11 UTC).
Next step: none for the reviewer; a head that adds only this file is confirmed in words.
Open decisions: none.

# Implementation audit 2: the stuck touch fix, the fixes (#147)

**0948728 PASS**

Reviewer: Fable 5.2, medium, the same reviewer as audit 1. Read: only the diff 830219e..0948728 (two files:
`docs/superpowers/features.md` +4, `packages/shell/tests/journeys/inputs.spec.ts` +56 -18) and the body. 830219e is
audit 1, cherry-picked from 189177b with the file unchanged. The two source files are as judged at dbe4842.

## Finding 1 (Important): fixed

Four rows under the other `inputs.spec.ts` rows in `features.md`, one per new journey, each naming its test by its
exact title. `tests/feature-map.test.ts` ran in CI's `test` job (success).

## Finding 2 (Important): fixed

- `holdAt` holds with Chromium's touch driver where it is there, else with `page.mouse` (cancel is a `pointercancel`
  on the window). The three `test.skip(browserName !== 'chromium', ...)` lines are gone.
- CI job `browser 4 of 6` (147557483458) ran all four on the tablet profile (WebKit) and they passed: tests 17 to 20,
  `inputs.spec.ts:438`, `:447`, `:471`, `:483` (1.7 s, 1.7 s, 1.3 s, 1.4 s).
- `browser 2 of 6` ran the four on small-phone (tests 29 to 32, pass). On computer they skip, as that profile has no
  touch screen (`browser 5 of 6`, tests 62 to 65).
- The body's WebKit line now names the tablet run.

## Finding 3 (Important): fixed

New journey "a finger on the game when the page loses focus stops walking the square": the picture held, `blur` on
the window, 0 px in 10 ticks. It fails without the fix (below).

## The tests still fail without the fix

On small-phone here, with `session.ts` and `TouchControls.svelte` from `main` and the tests from 0948728: 4 fail
(56.7, 54.0, 30.0, 30.0 px). At 0948728: 4 pass. The mouse path was shown to fail and pass the same way in audit 1's
scratch run (54 px without, 0 with).

## Nits and pre-existing

The body now says a finger kept on the stick through a pause must be lifted and put down again, and names both
pre-existing items (the `2d` `pointercancel` gap; any `pointerup` ending the picture finger). Their queue rows are
asked of the coordinator; not checked here.

## Edge cases

- Leaving mid-request: nothing is sent or saved. Focus loss on the picture: the new journey, small-phone here and
  tablet in CI. A hidden page with the stick held: audit 1's scratch run. PASS.
- Slow or failed network: the change makes no request. PASS.
- Smallest phone: the four journeys on small-phone (360 x 640), here and in `browser 2 of 6`. PASS.
- WebKit: `browser 4 of 6`, tablet profile, the four journeys pass. PASS. A real iPad: not tested.

## CI at 0948728 (every job ended)

`rules` success, `plan` success, `preview` success, `budgets` success, `build` success, `test` success, `lint`
success, `typecheck` success, `browser 1 of 6` to `browser 6 of 6` success (six jobs), `browser-all` success, `gate`
success, `commit-authors` success (twice), `private-names` success (twice). Two more, `commit-authors` and
`private-names` of run 48089055844, were cancelled after 14 seconds: the same workflow started again for the same
head 14 seconds later (run 48089103933) and both passed there. 22 jobs, none failed.

The body ends with "Requested by **McThayDT**" and carries the preview link line.

## What ran (cloud container, Node 22, Chromium only)

- Playwright `inputs.spec.ts` on small-phone and computer at 0948728: 17 pass, 11 skipped by profile, 0 fail.
- The four new journeys with the two source files from `main`: 4 fail.
- Not run here: `pnpm test`, `pnpm lint`, `pnpm typecheck`, the tablet profile (all read from CI).
