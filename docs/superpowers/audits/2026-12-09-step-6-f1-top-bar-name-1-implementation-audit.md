# Step 6 Sound, design round F1 (the top bar's name), pull request #188: implementation audit 1

- Current task: the one review of pull request #188 at 406849f, done; waiting for the fix to I1.
- Last commit: this audit file only (the reviewer changes nothing else).
- Next step: the builder fixes I1; the same reviewer rechecks only that fix, in words.
- Open decisions: none for the reviewer.

**406849f FAIL: 1 important**

Commit examined: 406849f9bdd0037d76f79e68cbe904fc6048edfa (branch `claude/project-thread-g3hqx6`, draft, lane 2).
Read from `main` (df27703): `REVIEW.md`, `docs/superpowers/features.md`. Judged against F1 of
`docs/superpowers/audits/2026-12-09-step-6-sound-design-round.md`. Written 2026-12-09 11:07 UTC.

## What holds

- **"Music and sounds" shows whole at 310 px.** Ran at 406849f on Chromium: `top-bar.spec.ts` on `small-phone` and
  `computer`, 15 passed, 5 skipped by profile.
- **The new case fails by itself.** With `top-bar.ts` put back to `main`'s and the shell rebuilt, "on a narrow page
  (310 px) a three-word name shows whole" fails on both profiles (`clipped` is true).
- **The bar and its buttons are unchanged.** Measured at 310, 320 and 360 px: the bar is 52 px tall, the name is 20 or
  41 px tall inside it, and the buttons are 44 by 44, 44 by 44 and 64 by 44.
- **Reaches.** One CSS rule in `top-bar.ts`; no exported symbol changed. The body names the bar's journeys.
- **Budget.** No part grows. **Lessons.** The body names the change that turned the new check red; the new case
  presses no key.

## Findings

### I1

- UNIT: `packages/shell/src/features/top-bar/top-bar.ts` (the name's rule), `packages/shell/tests/journeys/top-bar.spec.ts`.
- TAG: Important.
- REQUIREMENT: F1's EXPECTED ("the whole name shows at every size the Site shows an example, 310 px wide included");
  the pull request's own note ("no shipped example has one" too long for two lines).
- REASON: a shipped example's name, "The page around the game", needs three lines at 310 and 320 px. The bar shows
  two and drops the last word with no sign: it reads "The page around the". F1's own evidence named this example
  ("The page ar…").
- EVIDENCE: measured at 406849f on Chromium, the bar with its code link as the examples have it. At 310 px the name
  is 118 px wide, shows 41 px and needs 61 px (`scrollHeight` 61, `clientHeight` 41); the same at 320 px (128 px
  wide). At 360 px it fits in two lines. Picture:
  `/mnt/project-files/step-6-slice-end/design-round/review-188-the-page-around-the-game-310.png`. The other shipped
  names (Music and sounds, Move with anything, Open a window, Save and come back, Settings for everyone) show whole
  at 310, 320 and 360 px.
- EXPECTED: every shipped example's name shows whole in the bar at 310 px, and the journey proves it for the longest
  one, not only for a three-word name.
- FIX: make the longest shipped name fit at 310 px inside the 52 px bar (for example a smaller name on a narrow bar,
  or tighter buttons there), and run the new case with "The page around the game" as well. Correct the body's note.
  Files: `features/top-bar/top-bar.ts`, `tests/journeys/top-bar.spec.ts`, and the body.

### N1 (Nit)

A name that still does not fit (one very long word, or more than two lines) is now cut with no "…": a 154 px word in
118 px loses its end silently, where `main` showed "…". A sign that something is missing (a two-line clamp with "…")
would be honest. Noted for the next touch; I1's fix may settle it.

### N2 (Nit)

`top-bar.spec.ts`: the new case writes `automata.json` by hand, where `small-screens.spec.ts` uses the fixture's
`changeFile` for the same job (DRY).

## Edge cases

- Leaving mid-request: the change is one CSS rule and makes no request. The 15 top bar journeys ran: PASS.
- Slow or failed network: no request in the change. Same journeys: PASS.
- The smallest phone: measured at 310, 320 and 360 px wide on the `small-phone` profile, seven names each. "The page
  around the game" at 310 and 320 px: FAIL (I1). The rest: PASS.
- WebKit: CI job "browser 3 of 10" (148245203736) ran `[tablet]` "on a narrow page (310 px)": PASS. Not run here.

## CI at 406849f

Run 48287243506: gate, browser-all, browser 1 to 10 of 10, lint, budgets, test, typecheck, build, plan, rules,
private-names, commit-authors: all success. Run 48287243629: commit-authors, private-names: success. Run
48287243544: preview: success.
