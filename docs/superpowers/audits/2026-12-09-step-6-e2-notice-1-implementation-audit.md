# Step 6 Sound, Gauntlet E2 (the notice in the short box), pull request #186: implementation audit 1

- Current task: the one review of pull request #186 at 5c6a4ae, done; waiting for the fix to I1.
- Last commit: this audit file only (the reviewer changes nothing else).
- Next step: the builder fixes I1; the same reviewer rechecks only that fix, in words.
- Open decisions: none for the reviewer. To show the owner on waking: the notice's new look beside a screen, and
  the `pieces` budget (1210 to 1226).

**5c6a4ae FAIL: 1 important**

Commit examined: 5c6a4ae2b589aa824c6121f944a4e6392b269d40 (branch `claude/project-thread-g3hqx6`, draft, lane 2).
Read from `main` (46812cb): `REVIEW.md`, `docs/superpowers/features.md`. Spec: criteria 18 and 20 of
`docs/superpowers/specs/2026-12-09-step-6-sound-design.md`. Written 2026-12-09 09:13 UTC.

## What holds

- **The fix does what the body says at the size it names.** Ran at 5c6a4ae on Chromium (`small-phone` and
  `computer`): `small-screens.spec.ts` "20 (E2) ... framed 212 px box with the notice up" en and es, "5-e", all
  six "18" cases and both older "20 (E2)" cases: 22 passed. `place.test.ts`: 8 pass.
- **The new case fails by itself.** With `Popups.svelte`, `place.ts` and `Screen.svelte` put back to `main`'s and the
  shell rebuilt, the new case fails in en and es with 17 problems each (every menu, pause and win button "not all in
  view", "the list scrolls"), as the body says.
- **5-e's check is unchanged.** Only its setup moved (a 640 by 180 box, no notice). It still asserts the list is
  under 6em tall and scrolled before it reads the mask, so it cannot pass on a tall list.
- **Reaches.** `popupsPlace` has one caller, `parts/Popups.svelte` (text search at the head; Graphify's index, at
  69c248d, does not resolve the symbol, so its answer was not used). The body lists it. `Screen.svelte`'s `menu` is
  not exported. The journeys listed ran in CI.
- **The menu rule stays narrow.** `menu` still needs `!rows`, so only screens made of buttons, words and pictures
  pair up; a settings list never does.
- **Feature map.** One new row with its test; no journey lost its test.
- **Budget.** `shell/pieces` reads 1226 of 1226 (`scripts/check-line-budgets.ts`); the dated comment and the
  `owner-rules.md` line are there, under the 04:55 UTC overnight go.
- **Lessons in `REVIEW.md`.** The body names the change that turned the new check red; the new case sends events
  and holds no key; the measure is taken at 640 by 360 inside the 212 px box.

## Findings

### I1

- UNIT: `packages/shell/src/features/parts/place.ts`, `packages/shell/src/features/parts/Popups.svelte`.
- TAG: Important.
- REQUIREMENT: criterion 18 ("It still closes by its button"; in the short box "no word of the notice is cut or
  broken mid-word"); the body's own criterion 2 ("is whole inside the box"); the standing rule "accessibility first".
- REASON: the notice goes beside the screen however thin the gap is. When the gap is thinner than the notice needs,
  the column grows taller than the box: its close button and first words are cut off above the game, so it cannot
  be read or closed. On `main` the same notice is whole and can be closed there.
- EVIDENCE: measured at 5c6a4ae with journey 18's `noticeProblems`, the no-graphics-card notice kept up, menu,
  Settings and pause alike (stage 212 px tall; column as left, top, width, height from the stage):

  | Where | Text | Column at 5c6a4ae | Result | On `main` |
  | --- | --- | --- | --- | --- |
  | The example's frame, 640 by 360, en | Bigger 1 | 14, -40, 48, 238 | not whole in the box | whole, at the bottom |
  | The example's frame, es | Bigger 1 | 14, -111, 48, 309 | not whole | whole |
  | The example's frame, en | Bigger 2 | 15, -67, 13, 264 | not whole; 13 px wide, 44 px close | whole |
  | The example's frame, es | Bigger 2 | 15, -148, 13, 344 | not whole | whole |
  | 600 by 212 box, es | Normal | 12, -59, 64, 259 | not whole | whole |
  | 620 by 212 box, es | Normal | 12, -13, 74, 213 | not whole | whole |
  | 700, 800, 1000 by 212, es | Normal | 114 to 208 wide | no problem | whole |

  `popupsPlace` also returns a width below zero when the gap is under twice `gap` (`width: side - 2 * gap`); no
  size tried reached it, since under 600 px the card fills the width and `side` is 0.
- EXPECTED: the notice goes beside a screen only where the column fits whole in the box with its close button; where
  it does not, it keeps `main`'s place at the bottom middle, so it can always be read and closed.
- FIX: in `place.ts`, take the side only when the column is wide enough (a least width in em passed in `size`, about
  what 640 px gives at Normal text), else fall through to the bottom place; or have `Popups.svelte` fall back when
  the column measures taller than the stage. Add a `place.test.ts` case for a thin gap, and a journey case in
  `small-screens.spec.ts` that runs `noticeProblems` in the framed box at Bigger text (and a 600 px wide box) and
  expects none. Files: `parts/place.ts`, `parts/Popups.svelte`, `tests/features/parts/place.test.ts`,
  `tests/journeys/small-screens.spec.ts`, and the body.

### N1 (Nit)

`Popups.svelte`: `wide` holds the pop-ups' height, not a width. A name that says so (owner rule: full, clear names).

### N2 (Nit)

`Popups.svelte`: while the notice is beside a screen, `wide` keeps the height last measured at the bottom. A pop-up
that changes or is replaced there is judged by the old height. No wrong place was seen; noted for the next touch.

### N3 (Nit)

`Screen.svelte`: in two-to-a-row, words take a full row (`[&>p]:col-span-2`) but a picture (`img.picture`) takes half
a row. No test game menu has one.

### Note for the owner (not a finding)

The notice beside a screen is a new look: words at 11.9 px (17 px elsewhere), about eight short lines at 640 px. It
is a changed picture and needs the owner's look (`visual-check`); the body says so.

## Edge cases

- Leaving mid-request: the diff adds no request (searched the diff for `fetch`, `await` in `src/`: none). Ran the new
  case, which leaves the menu, pause and win screens with the notice up: PASS.
- Slow or failed network: no request in the change; nothing loads later (the column is styled by classes already in
  the page). The 22 journeys above ran: PASS.
- The smallest phone: `small-phone` profile ran the cases above: PASS. Measured too at 360 by 640 (es, Bigger 2) and
  568 by 320 (es): the notice stays at the bottom, no problem. The short box at Bigger text and at 600 to 620 px
  wide: FAIL (I1).
- WebKit: CI job "browser 6 of 10" (148172229523) ran `[tablet]` "5-e" and both new "20 (E2)" cases: PASS. Not run
  here (no WebKit in the container).

## CI at 5c6a4ae

Run 48266189271: gate, browser-all, browser 1 to 10 of 10, lint, budgets, test, typecheck, build, plan, rules,
private-names, commit-authors: all success. Run 48266201206: commit-authors, private-names: success. Run
48266189002: preview: success. Run 48266189056 (commit-authors, private-names): cancelled, replaced by the same
jobs in the runs above, which are green.
