**7967619 PASS**

- Task: one review (lane 2) of Framework #250, S10a-1d, the full-screen slow-device and flashing-lights start-up pages.
- Last commit: this audit file (recheck), on branch `claude/project-thread-ldznpu` from `main` ad3360d.
- Next step: none for this reviewer; the builder cherry-picks this recheck and merges.
- Open decisions: none.

Reviewer: Opus 5.5, medium, 2026-12-17 ~01:56 UTC. Read from `main` (ad3360d): `REVIEW.md`, the review skill,
`docs/superpowers/features.md`, the spec `docs/superpowers/specs/2026-12-16-step-10a-notice-modal-design.md`.
Judged: the diff `origin/main...abbf085`, the body of #250 and the owner-approved mockup
https://claude.ai/artifact/1Y9GpU7FKPkHhNFwWnnBDx (its files in
`/mnt/project-files/step-10a-build/notice-modal-mockup/`).

## What ran (at abbf085, in a cloud container, Chromium only)

- `pnpm install --frozen-lockfile`, `pnpm lint` (749 files formatted, no warnings), `pnpm typecheck` (0 errors),
  `pnpm test`: 1445 pass, 0 fail.
- `bun scripts/check-line-budgets.ts`: modals 75/100, pieces 394/450, host 328/450, root 348/350, start 693/700. The
  same after a trial merge of `main` ad3360d (#251 touched `start.ts`): clean merge, start still 693/700.
- `notice-page.spec.ts` on computer and small-phone: 21 pass, 1 skipped (the wheel case is the computer's).
- `notice-page-boards.spec.ts` on computer: 72 pass (5.3 min). Here phoneU en drew three lines, as the mockup does.
- The 72 pinned fixtures in `packages/shell/tests/fixtures/notice-modal/{full,flash}/` parse equal to the mockup's 72
  json files (a script compared each parsed file: 72 files, 0 differ; only the formatting changed).
- Pictures beside the boards: a script shot the PR preview (https://pr-250-automata-framework-preview.ruken-beta.workers.dev,
  the real build, nothing written into the page) the mockup's way at scale 2: 36 notice pages, 36 warning pages and
  36 menus after OK, and diffed each against its mockup PNG (a pixel counts when a channel is off by more than 24):
  108 pictures, every one 0.0000% different. No board differs, so the owner's tolerance was not needed here.
- Row 6-n's check turns red on `main`'s code: with `main`'s `Popups.svelte` put back, `small-screens.spec.ts` "6-n"
  fails with 30 layout reads over 30 idle frames (Expected 0, Received 30); with this head's file it passes (CI).
- A throwaway journey (not committed): Japanese saved, its words pack held 3 s by the network. The game waits for the
  pack before its first frame, so the notice draws in Japanese from its first frame
  ("この端末ではゲームの動きが遅くなることがあります"), its button "OK". Pass.
- Graphify (index at ad3360d, `main`): `rendererName` had one caller, `begin()` in `start.ts` (now
  `drawsWithoutGraphicsCard`); `parts.ts` is imported by `ask-first.ts`, `Dialog.svelte`, `start.ts`, `host.ts`,
  `languages.ts`, `make-host.ts`, `navigate.ts`, `Popups.svelte`, `Shell.svelte`, `startup.ts`, `parts.test.ts`. A
  grep at abbf085 for `parts/parts`, `rendererName`, `noGraphicsCard` and `askFlashing` finds no other reader. All are
  in `## Reaches`. Pass.

## CI at abbf085 (every job ended before this verdict)

gate, browser-all, browser 1 to 10 of 10, budgets, test, lint, typecheck, build, commit-authors (two), rules, plan,
preview, private-names (two): all success. None was red, so no log needed reading.

## Criteria (spec 1 to 12)

| # | Result | Evidence |
|---|---|---|
| 1 | PASS | `notice-page` "1:" (ran here, computer + small-phone): page up before the first screen, `started` false, no `.popup`, OK to the menu, not after a reload. |
| 2 | PASS | "2:": a game starting in play has 0 ticks, no HUD, not `play` behind both pages; the HUD shows after; pause/resume hold no words. |
| 3 | PASS | "3:" journey + `startup.test.ts` "remembered only once answered". |
| 4 | PASS | `page.spec.ts` criterion 10 pair, now on the page (CI). |
| 5 | PASS | `notice-page-sizes-1/-2` (CI, computer + tablet): 8 boxes x 6 languages x 4 looks; the wheel case ran here. |
| 6 | PASS, with P1 | Same journeys: menu, Settings, pause whole after OK. One named, self-expiring exception, see P1. |
| 7 | PASS | "7:" Enter, Space, Escape, pad A, pad B, tap, Back (ran here, both profiles); focus, `aria-modal`, name. |
| 8 | PASS | `modals.test.ts` six cases (the spec's six); `parts.test.ts` dialog cases unchanged. |
| 9 | PASS | `words.test.ts` exact words in six languages, `noGraphicsCard` gone. |
| 10 | PASS | Every listed journey swaps `noGraphicsCard` for `standInPopup` (the old note's own words, per language); no assertion deleted or loosened (diff read line by line); "20 (E2, I1)" keeps its `knownGap`; only the `frames(page, 2)` wait went. |
| 11 | PASS | 72 boards pinned and passing here; 108 pictures 0.0000% off the mockup (above). The `otherWrap` for `full/phoneU-en` is the owner's tolerance (2026-12-17 01:15 UTC), applies to that one board only, and only when the drawn title is not near the board's. |
| 12 | PASS | budgets (none raised; `modals` split out of `pieces`), lint, typecheck, test; 6-n red on main (above); `popups.test.ts` no `requestAnimationFrame`. |

## Edge cases

- Leaving mid-way: "3:" (a reload with the page up shows it again, mark unset) and "7: Back" (the browser's Back gives
  the safe answer, the menu shows). Ran here on computer and small-phone. PASS.
- Slow or failed network: the page needs nothing from the network; a saved language's pack held 3 s still gives a
  Japanese page from its first frame (throwaway journey above, small-phone). PASS.
- The smallest phone: criterion 5 at 360 by 640, 640 by 360 and the Site's 310 by 174 box (CI, sizes-1/-2), the boards
  for phoneU, phoneS and siteBox (ran here, 72 pass). PASS.
- WebKit: no WebKit here. CI's tablet profile (iPad, WebKit) runs `notice-page`, `notice-page-sizes-1/-2`: browser 1 to
  10 of 10 and browser-all green at abbf085. PASS (CI).

## Findings

**I1. Important.**
UNIT: the body of #250, "## Tests changed, and why" (or "## Acceptance criteria").
REQUIREMENT: `REVIEW.md` Lessons: "A new or changed check in a test: the body names the change that turned it red;
with none, Important."
REASON: the new checks (`notice-page`, `notice-page-sizes-1/-2`, `notice-page-boards`, `modals.test.ts`, the new
`startup.test.ts` cases, small-screens "6-n", `popups.test.ts`) and the changed ones (`page.spec.ts` criterion 10,
`words.test.ts`) are listed by criterion, but neither the body nor a commit message says what turns any of them red.
EVIDENCE: body at abbf085; commit messages b47be64 to abbf085 (read in full).
EXPECTED: one line per new or changed check naming the change that turns it red, e.g. "6-n: `main`'s once-a-frame
`Popups.svelte` gives 30 reads in 30 idle frames (reviewer ran it: Expected 0, Received 30)"; "notice-page,
-sizes, -boards: on `main` no `.dialog.full` shows, so `fullPageUp` throws"; "modals.test: no `modals.ts` on main";
"startup.test: no `tellSlowDevice`, no `full` on `askFlashing`"; "words.test: `mayRunSlowly`/`ok` absent,
`noGraphicsCard` present on main"; "page.spec criterion 10: on main the note is a pop-up, not a dialog".
FIX: edit the body only (`gh api` with `-F body=@file`), keeping its first two lines, the preview link line and the
last line. No code or test changes. The reviewer rechecks the body.

**P1. Pre-existing.** In Portuguese in the Site's 310 by 174 box, the menu's and pause's "Configurações" is cut at
every text size. The builder reports it the same on `main` 3825629; this change does not touch the menu or pause
views, and before it a pop-up there only took more room. Not re-run on `main` here (the six-language build is not on
`main`'s preview). Criterion 6 says "no filter": the gap is filtered by name, and the check fails once the gap goes,
which is the honest way to keep it seen. Owed: a queue row for it (none in `main`'s `docs/superpowers/queue.md`).

**N1. Nit.** `Popups.svelte`: while a pop-up shows, `measure` runs on every attribute, text or child change anywhere
in the stage (a HUD chip's number each tick, an animation's style each frame), and with none showing each change still
writes `--popups: 0px` and calls `parts.hold(false)`. Cheap, and never worse than the old every-frame loop; worth a
note if a busy HUD ever shows in a profile.

**N2. Nit.** The spec named `parts/modals.ts` inside `pieces`; it is `features/modals/modals.ts`, its own part
`modals` (75/100), split because `pieces` would be 467/450. That follows the split-never-raise rule and the layer test
places it under `parts`. Noted only.

**N3. Nit.** The spec's edge case asked for a unit test with a late words file; none was added. The throwaway journey
above shows the case cannot arise (a saved language's pack loads before the first frame). A committed test would keep
that true.

**N4. Nit.** `parts.test.ts:79` still says `parts.say('noGraphicsCard')`, a word no longer in the files (named in the
body). Any word works there; a live word would read better.

## What is good

The stack is small, one job, on core's `stateMachine`, with exactly the levels that have a user; the start-up step is
one more link in the chain; the `full` look lives beside `short` in `Dialog.svelte` and leaves every other dialog as it
was; the stand-in pop-up keeps the old words so no check got easier; the build matches all 108 mockup pictures.

## Recheck at 7967619

Old line 1: `**abbf085 FAIL: 1 important**`.

- I1 fixed. The body now has "## What turns each new or changed check red": one line each for `notice-page`,
  `-sizes-1/-2`, `-boards`, criterion 2, `modals.test.ts`, `startup.test.ts`, `words.test.ts`, `popups.test.ts`,
  small-screens "6-n" (with the reviewer's run), `page.spec.ts` criterion 10, and the stand-in journeys. A diff of the
  body before and after shows only that section added: the first two lines, the preview link line and the last line
  are kept.
- Code unchanged: `git diff --stat abbf085 7967619` shows only this audit file (cherry-picked). CI at abbf085 stays
  as recorded above; a body edit and an audit file change no product code.
- P1 (queue row owed) and N1 to N4 stand as notes, not blocking.
