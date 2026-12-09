# Step 7 Languages (S7-1, Framework #190): implementation audit 1

- Task: the one review of pull request #190 (lane 2); read-only but for this file.
- Last commit: 276dd52 (slice branch `claude/project-thread-gnqrva`), judged 2026-12-09T15:20Z.
- Next step: the builder fixes I1 and I2; this reviewer rechecks only those fixes at the new head.
- Open decisions: none.

Reviewer: Fable 5.2, medium, fresh context. Read from `main` (92107f4): `REVIEW.md`, `docs/superpowers/features.md`.
Read at the head: the spec `docs/superpowers/specs/2026-12-09-step-7-languages-design.md`, the Gauntlet file, the pull
request's body (as edited 15:18Z) and the whole diff `main...276dd52`. The code was first read and run at f03e956;
`git diff --stat f03e956 276dd52` is two docs files (the spec's N5 wording and plan audit 2), so every run below
holds for 276dd52.

**Verdict: 276dd52 FAIL: 2 important**

The code met every criterion I could run. What blocks is a red CI piece at the head and gaps in `## Reaches`.

## Findings

**I1 (Important). CI is red at the head, on a case with no flaky record.**
- UNIT: `packages/shell/tests/journeys/saves.spec.ts` line 539, "edge case: hidden on the checkpoint frame or
  anywhere in play, then reloaded at once, 40 times: the save always reads", `[computer]`.
- REQUIREMENT: `REVIEW.md` "Edge cases and CI" (every job at the judged commit ends, each one not green is read);
  `CLAUDE.md` "Retries: none" and "A flaky test is fixed or deleted, never retried".
- REASON: ci 48332316306 on 276dd52 ended with `browser 1 of 10` failed (job 148404167041), so `gate` failed and
  `browser-all` was skipped. No file in `docs/superpowers/flaky/` names this case.
- EVIDENCE: the job's log: `TimeoutError: page.waitForFunction: Timeout 15000ms exceeded` at `saves.spec.ts:25`,
  called from line 575 (`ticks`, in a round of 20 or later: play after the Autosave card is clicked, and the game's
  tick stands still for 15 s). 55 passed, 1 failed in that piece. Not reproduced here: the case alone, 6 times on 3
  workers at f03e956, 6 passed. It passed on `main` in its last 10 push runs and on this branch at 6ff3432
  (ci 48329608802). So its cause is not known. One thing to rule out first: the case runs only on `computer`, and
  this pull request adds the one thing that stops ticks on a computer alone, the pause when the window is left
  (`navigate/navigate.ts`, the `blur` listener). The job's `error-context.md` says which screen was up.
- EXPECTED: every job green at the head that is merged, with no rerun; a flake has its record and its cause.
- FIX: read the failed job's page snapshot; if the pause screen was up, the fault is step 7's and is fixed in
  `navigate/navigate.ts` with a case in `menus-help.spec.ts`; if not, record it in
  `docs/superpowers/flaky/2026-12-09-saves-forty-reloads-tick-still.md` and fix or delete the case. Files:
  `navigate/navigate.ts`, `menus-help.spec.ts`, `saves.spec.ts`, the flaky record, and nothing else.

**I2 (Important). `## Reaches` leaves out callers and the template's readers.**
- UNIT: the pull request's body.
- REQUIREMENT: `REVIEW.md` Order 2 ("a caller left out is Important") and its Lessons line on a changed template.
- REASON AND EVIDENCE (search of the branch; Graphify's index is at 69c248d, before these files changed):
  - `access/narrate.ts` `createNarrator` changed what it says; its caller `access/access.ts` (`createAccess`) is not
    named.
  - `theme/classes.ts` `key` and `popup` changed; their readers `controls-screen/ControlRows.svelte` and
    `parts/Popups.svelte` are not named (the body's "Changes outside the spec's list" tells the change, not who
    reads it).
  - `packages/create-automata/template/README.md` changed, and the body no longer lists the template's readers
    (`scripts/check-line-budgets.ts`, `packages/tools/tests/lib/tools.ts` `templateGame`, the `newcomer` journey);
    the earlier body pointed at the spec's list, the edit of 15:18Z dropped it.
  - Not in the list of what changed: `packages/shell/package.json` (`exports`, `files`), `tsconfig.build.json`,
    `knip.json`, `tests/no-content.test.ts`, `tests/scripts/check-line-budgets.test.ts`, the READMEs, the `verify`
    skill.
- EXPECTED: each changed exported symbol with its callers, and every reader of the template.
- FIX: the body only. Graphify agrees that `createWords`, `makeHost`, `openBox`, `createNavigator` and
  `openControlsBanner` have one caller each outside tests, `begin()`, which the body names.

## Nits (not blocking; fixed when the file is next touched, or queued)

1. `languages/languages.ts`: `shellLanguages` is exported and read only by a test that checks it against the same
   list (YAGNI).
2. `letters/fetch.ts`: a font that fails stays in `document.fonts`, and the next try adds a second face for the
   same file.
3. `languages/languages.ts`: after the answer the focus goes to `.view [role="radio"][aria-checked="true"]`; a
   player who left the Language screen in the 0.3 s before the question lands on whatever ticked row the screen
   they are on has (beside queue row 7-b, B4).
4. `navigate/navigate.ts`: a laptop with a touch screen and a mouse never pauses when its window is left. It is as
   the spec says ("never on a touch device"); a line for the owner's walk.
5. The spec's parts table still says `pieces` 750, `banner` 550 and one `languages` part; `tests/parts.ts` says
   768, 575, and `letters` beside `languages` (plan audit 2, N2).
6. The Gauntlet file's four lines at its top are stale (last commit c641910, two open cards, both answered).
7. The body does not name the `tablet` run of `languages.spec.ts` by its job (the spec's review focus), nor the
   fonts' measured sizes (task S7-1.8); both are in the Gauntlet file and the shell's README.
8. The `verify` skill's new line was made without the owner. `CLAUDE.md` gives a `verify` edit the lane of its code,
   so it does not block; it is listed for the owner in the Gauntlet file and the body, and must reach them.

## What I ran (f03e956, the same code as 276dd52)

| Check | Result |
|---|---|
| `pnpm lint` | exit 0, 526 files formatted |
| `pnpm typecheck` | exit 0, 397 files, svelte-check 0 errors |
| `bun scripts/check-line-budgets.ts` | exit 0: `letters` 161 of 200, `languages` 149 of 200, `banner` 573 of 575, `pieces` 767 of 768, `navigate` 418 of 450, `play` 321 of 350, `start` 700 of 700, `screens` 850 of 850, `look` 550 of 550 |
| `pnpm knip` | exit 0 |
| `pnpm test` | 1019 pass, 0 fail, 147 files |
| `languages.spec` and `menus-help.spec` on `computer` and `small-phone` | 40 passed, 10 skipped by profile, 7.7 min |
| `saves.spec` line 539 on `computer`, 6 times, 3 workers | 6 passed |

Criteria 1 to 14: each has the test the body names, and each ran green above or in CI. The owner's choices hold:
six languages; Noto Sans for all (`letters/fonts.ts` is the one place a Noto family is spelled; the other files
write only the `var(--automata-letters, 'Noto Sans')` fallback the spec asks for); `languages` and `letters` at 200
each; `banner` 575. `keep.ts`, `pointer.ts` and `places.ts` are pure (no `Date`, timer or page). One loader fetches
packs and fonts. The layer list and the parts table agree. Every changed line of an existing journey is named in
the body with why, and none is loosened. Feature map: every journey the change touches has its row and test.

## CI at 276dd52 (ci 48332316306, commit-authors 48332316308, preview 48332316236; every job ended)

- success: `plan`, `rules`, `lint`, `typecheck`, `test`, `build`, `budgets`, `private-names` (2), `commit-authors`
  (2), `preview`, `browser` 2, 3, 4, 5, 6, 7, 8, 9 and 10 of 10.
- failure: `browser 1 of 10` (I1), `gate` (because of it). skipped: `browser-all`.

## Edge cases

- Leaves mid-request: PASS. `languages.spec` "3: a reload 3 s into the count" and "edge: the page hidden 2 s into the
  count", run here on `computer` and `small-phone`, and on `tablet` in job 148404167041 (cases 40 and 45).
- Slow or failed network: PASS. "7: while the pack and the letters are held back", "edge: a pack and letters that
  fail", "edge: the Latin letters failing at start-up", "edge: ... offline fetches nothing": run here on both
  profiles, and on `tablet` in the same job (cases 50 to 53).
- The smallest phone: PASS. "8: the Language screen with six languages, at each text size" and "8: in the example's
  short box (640 by 360, the game's box 212 px)" on `small-phone` here; the real Examples frame was measured by
  critics B and C (Gauntlet file), not again by me.
- WebKit: PASS for `languages.spec` on `tablet` (job 148404167041, cases 29 to 63 passed, the 100 ms case skipped
  by profile). `menus-help.spec` on `tablet` and `[phone-webkit] look.spec` were not in piece 1 (its log lists its
  files), so they ran in the nine green pieces; I did not open those nine logs. The pointer and the window's `blur` on the Mac's Safari are the owner's walk: assumed to pass, not tested.
