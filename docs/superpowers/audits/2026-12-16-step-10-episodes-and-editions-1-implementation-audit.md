5fb20c4 PASS

- Task: the one review of step 10 S10-1 (Episodes and editions), pull request #234, lane 2; the final verdict
- Last commit: judged at 5fb20c4 (claude/project-thread-lqmz5d); before it 0a860e2, 703be14, first judged at 6836700
- Next step: none for this reviewer; the builder cherry-picks this file and merges. I5 is NOT fixed: it is queue row
  10-cue
- Open decisions: the owner's card in the build thread on row 10-cue's sign (the list's scroll bar or a small mark)

## Recheck at 5fb20c4

The line before this recheck: `0a860e2 FAIL: 1 important`. Read 2026-12-16 06:25Z: the diff `0a860e2..5fb20c4`
(two files: this audit, cherry-picked, and `docs/superpowers/queue.md` row 10-cue; no code changed, so the measures
at 0a860e2 below stand), the pull request's body, and CI at 5fb20c4.

- **The scope of this PASS.** After three failing rounds on the short list's sign (I1, I4, I5) the coordinator
  reassessed, as the `review` skill says, under the owner's rule of 2026-12-09 14:03 UTC (what is left after two
  rounds becomes a queue row and does not hold the step): I5 leaves this pull request and is row 10-cue. This PASS
  says everything else in #234 is right and I5 is held whole in that row. It does not say I5 is fixed: Settings and
  Accessibility in the 212 px box at Bigger text 2 with the letters still show no sign of the rows below, a step back
  from `main`, and that ships with this merge.
- **Row 10-cue holds I5.** It names where (Settings and Accessibility, the example's 212 px box, Bigger text 2 with
  the letters, English and Spanish), that it is a step back from `main`'s 2.2em fade, the measure (9.7 px band on
  the gap, 0 pixels changed, 259, 277 and 107 px hidden, `step-10-review/recheck-2/sign/`), the fix (one designed
  sign that does not depend on where a row ends, mockup first, at Normal, Bigger text 1 and 2; "10-cue" measures
  what is drawn and fails today), lane 2, waits on nothing. The Spanish three-line card stays in it.
- The body names it under "## Left over", keeps its play link line and ends "Requested by **McThayDT**".
- **Nit N4.** The body's "What it does" still says the 0.44em fade shows more is below on Settings and
  Accessibility; "## Left over" says the truth. The row and this file are the record.
- Still open as notes: N1, N2.

CI at 5fb20c4 (run 49733336186, read 06:25Z, every job ended): gate, browser-all, browser 1, 2, 3, 4, 5, 6, 7, 8,
9 and 10 of 10, build, typecheck, lint, budgets, test, rules, plan, preview, private-names (2) and commit-authors
(2): all success. No job red, none still running. Edge cases: as read in the first review and the rechecks; no
code changed since.

## Recheck at 0a860e2

The line before this recheck: `703be14 FAIL: 1 important`. Read 2026-12-16 06:13Z: only the fix diff
`703be14..0a860e2`, a new build of 0a860e2 in the example's shape (640 by 360 page, 212 px game box), measured at
English and Spanish, Normal text and Bigger text 2 with the letters, on "Your saves", Settings, Accessibility and
Sound (`step-10-review/recheck-2/sign/`, script `sign.cjs`), the question driven by finger again at three looks
(`recheck-2/drive3/`), and CI at 0a860e2.

- **I4: fixed.** CI's `browser 7 of 10` is green at 0a860e2, case 7 unchanged. Here the damaged card's words take
  86 px of the 103 px list in English and Spanish at Bigger text 2 with the letters (they run on as one text in the
  16em box), against 93 px clear of the 9.7 px band.
- The changed check is named in the body: "10-cue" now expects `--fade` 0.44 where it expected 0.8.
- The finger drive passed again at three looks: the question's words, "Not now" changes no key, yes puts the earlier
  text in the slot byte for byte, `:before` is empty, play shows "Stars 4" ("Estrellas 4").

**I5 (I1 open again, from the I4 fix). On Settings and Accessibility in the 212 px box at Bigger text 2 with the
letters, the 0.44em band changes nothing a person can see, so nothing says more rows are below.**
- UNIT: `Screen.svelte` (`--fade` 0.44em in a short list); `small-screens.spec.ts` case "10-cue".
- REQUIREMENT: the first review's I1 (a list with rows hidden below shows it, as on `main`); `visual-check`.
- EVIDENCE: `sign.cjs` shoots each list with its mask and with the mask taken off, and counts the pixels that differ
  by 16 or more of 255. Bigger text 2 with the letters, list 103 px, band 9.7 px: Settings 0 pixels (largest change
  10 of 255) with 259 px below in English and 277 px in Spanish; Accessibility 0 pixels with 107 px below in both.
  Two whole rows end 10 px above the list's foot, so the band lies on the empty gap between rows
  (`recheck-2/sign/en-text2-letters-settings.png`, `en-text2-letters-access.png`). No scroll bar is drawn (0 px).
  The same four lists at Normal text change 506 to 631 pixels, "Your saves" 3981 to 3994, Sound 511 to 522. At
  703be14 the 17.68 px band did reach the second row there. "10-cue" reads the `--fade` value, never whether the
  band meets a row, so it is green while the sign is not there.
- EXPECTED: wherever a short list hides rows below, a person sees it at rest, at every text size, and the damaged
  card's words stay readable at some scroll (I4 stays fixed).
- FIX (bounded; `Screen.svelte`, `theme/classes.ts`, `List.svelte`, `small-screens.spec.ts`): a sign that does not
  depend on where a row happens to end, the builder's choice of one: a small mark drawn in the list's foot when
  rows are hidden below (not a mask over words), or the list's own scroll bar shown in a short list. "10-cue" must
  fail by itself when the sign is not seen: it measures drawn pixels or the mark's box on Settings at Bigger text 2
  with the letters, not the value of a property. Text sizes between Normal and Bigger text 2 were not measured here.

CI at 0a860e2 (run 49731303798, read 06:14Z, every job ended): gate, browser-all, browser 1, 2, 3, 4, 5, 6, 7, 8,
9 and 10 of 10, build, typecheck, lint, budgets, test, rules, plan, preview, private-names (2) and commit-authors
(2): all success. No job red, none still running. The pull request's head is 0a860e2, its body has the play link line
and ends "Requested by **McThayDT**". Edge cases: not read again case by case; the fix touches only how a short
list and a damaged card are drawn.

## Recheck at 703be14

The line before this recheck: `6836700 FAIL: 3 important`. Read 2026-12-16 05:45Z: only the fix diff
`6836700..703be14`, a new build of 703be14 measured with the same scripts (280 rows, `step-10-review/recheck/`), the
question driven by finger again at three looks, and CI at 703be14.

- **I1: fixed, with one new break (I4).** A list under 8em keeps a 0.8em band (`--fade`). Of the pull request's 140
  rows, none has rows hidden below with no fade (38 short lists with more below, each with a 13.6 px band at Normal or
  17.68 px at Bigger text 2). Settings in the 212 px box at Bigger text 2 with the letters ends on the band
  (`recheck/pr-example-640x360-en-text2-letters-settings.png`). The new `small-screens.spec.ts` case "10-cue" and
  case 7's "more saves are hidden below and nothing says so" hold it.
- **I2: fixed.** The picture hides only at `[@container(max-height:16em)]`. On the small phone held sideways (640 by
  360, bare) the cards read `74P,74P,74P,69D` again, as on `main`; pictures are hidden only in the 212 px box (8 of
  140 rows). The new case "held sideways in a bare page (640 by 360), a save card still shows its picture" holds it.
- **I3: fixed.** The body names all 13 callers of `createSaves` and `saves-screen/files.ts`, and still has its play
  link line.
- **N3: done** (a comment on `remove`'s order). N1 and N2 stay notes.
- The narrowed check is named in the body: `unreadCards` now measures only damaged cards, since an ordinary three-line
  Spanish card is taller than the room the band leaves (row 10-cue keeps that part).

**I4 (new, from the fix). In Spanish at Bigger text 2 with the letters, the damaged card's words sit under the band at
every scroll, and CI is red on it.**
- UNIT: `Screen.svelte` (`--fade` 0.8em in a short list), `SaveCard.svelte`.
- REQUIREMENT: criterion 7 ("every part inside each box that clips it (the card's fade too)"); a red CI job.
- EVIDENCE: CI run at 703be14, `browser 7 of 10`, failure: `[small-phone] save-cards.spec.ts:537` "7: the damaged
  cards and their question are whole at each size, text size and language, in the 212 px box" found
  `640x360 example es text 2 letters list: words not readable at any scroll: "Guardado automático Esta partida está
  dañada. Se g" (102 px of words, 103 px of list, fades 0 + 18 px)` and the same at `640x212`. 186 passed, 1 failed.
  Here the same card measured 97 px (this container's letters are a little narrower), so it passed locally; CI's
  number is the one that counts. English is whole.
- EXPECTED: the damaged card's three lines are readable clear of the band at some scroll, in Spanish too, and the
  list still says more is below.
- FIX (bounded; `Screen.svelte`, `theme/classes.ts`, `SaveCard.svelte`, `save-cards.spec.ts`): the builder's choice
  of one. Draw the short list's sign where no word is (for example in the list's own 10 px foot padding, or a band no
  taller than it), or let a damaged card's words take less height in the short box (the two lines on one row when
  they fit). No retry: the case must be green in CI's small-phone piece.

CI at 703be14 (read 05:45Z): build, test, typecheck, lint, budgets, rules, plan, preview, private-names (2) and
commit-authors (2): success. browser 1, 2, 3, 6, 8, 9 and 10 of 10: success. browser 7 of 10: failure (I4, log
read). browser 4 and 5 of 10: still running. Edge cases: the failed-network journey of `earlier-save.spec.ts`
passed on `computer` in piece 7 (its log, read); the other edge-case journeys and the `tablet` (WebKit) runs were
not read case by case. The next recheck reads all ten pieces.

## The first review, at 6836700 (line 1 then: `6836700 FAIL: 3 important`)

- Judged at 6836700; the measures ran on a build of a94b3b3, and 6836700 is a94b3b3 plus a merge of `main` that
  touches neither `Screen.svelte` nor `SaveCard.svelte`

# Step 10 S10-1 review: damaged saves say so, and offer the save before them

Verdict: **6836700 FAIL: 3 Important, 3 Nit.** Reviewer: Fable 5.2, medium. Written 2026-12-16 05:13Z.

Read from `main`: `REVIEW.md`, `docs/superpowers/features.md`. Then the spec
(`specs/2026-12-16-step-10-episodes-and-editions-design.md`, criteria 1 to 8), the body's `## Reaches`, the two critic
audits and their rechecks, and the diff `main...6836700`.

The feature itself is sound. Core's `stateOf`, the earlier key, `playable` and `restoreEarlier` do what criteria 1 to 4
say, and the question works by finger in the 212 px box. What fails is the fix for the card critic's I1 (8d75997): its
two shell-wide rules reach screens and sizes this step does not own.

## What ran

- At 6836700: `pnpm test` 1241 pass, 0 fail; `pnpm typecheck` no errors (461 files, 30 Svelte files); `pnpm lint` clean.
- The journeys did not start here: this container's Chromium is not the build the repo's Playwright 1.65.1 asks for,
  so `playwright test` failed at launch for all 80 cases. That is not a check. The journeys' evidence is CI's.
- Measured with the container's own Playwright and Chromium, on two builds made by `scripts/preview.ts build`: `main`
  at 9174fe0 and the pull request at a94b3b3. Each was served bare and as an example (a `page` file with the top bar
  and the controls banner, as `framed` makes it). 7 looks (the example at 640 by 360, whose game box is 640 by 212; a
  bare 640 by 212; the small phone sideways 640 by 360 and upright 360 by 640; 844 by 390; the tablet 810 by 1080; the
  computer 1280 by 720), 4 text looks (English and Spanish, Normal and Bigger text 2 with the dyslexia-friendly
  letters) and 5 screens ("Your saves", Settings, Sound, Accessibility, Language): 280 rows. Each row reads the list's
  height in px and em, how much is hidden below, its computed `mask-image`, the room its scroll bar takes, whether a
  row straddles the list's foot, and each save card's height and whether its picture shows.
- Driven by finger (`locator.tap`) in the example's 212 px box on the pull request's build, at English Normal, English
  Bigger text 2 with the letters and Spanish Bigger text 2 with the letters: Continue, the damaged Autosave card, the
  question, "Not now", the card again, the main answer. Storage read before and after each answer.
- Scripts, `report.json`, `drive.txt` and the pictures named below: project files `step-10-review/`.
- Graphify (index at de83a0f): callers of `createSaves`, `importSlot` and `takePicture`; the rest by search at 6836700.

## Important

**I1. A short list now shows nothing that says more is below, on Settings and Accessibility too.**
- UNIT: `packages/shell/src/features/screens/Screen.svelte` (`faded`).
- REQUIREMENT: the drunk-grandma rule ("nothing that needs explaining"); criterion 8 (the step changes no other
  screen's journey); `REVIEW.md`'s lesson on the 212 px box.
- REASON: under 8em the list drops both fades for every screen, not only "Your saves". Where the last row in view
  ends at the list's foot, the fade was the only sign of more. A touch scroll bar takes no room and is unseen.
- EVIDENCE (example at 640 by 360, game box 640 by 212, Bigger text 2 with the letters, list 103 px = 4.68em):
  - Settings: `main` has the mask and Sound fades out; the pull request has `mask-image: none`, bar 0 px, no row
    straddling the foot, and 259 px hidden below (277 px in Spanish). The screen shows Language and Sound, whole,
    then "Back": Controls, Accessibility, Full screen and the frame counter look as if they are not there
    (`pr-example-640x360-en-text2-letters-settings.png` beside `main-example-...-settings.png`).
  - Accessibility: the same, 107 px hidden, no mask, no bar, no row straddling.
  - "Your saves" with the damaged Autosave: the card ends at 101 px of the list's 103 px, the next card starts at
    107 px, and 400 px are hidden (464 px in Spanish): one save shows, three are below
    (`en-text2-letters-1-after-continue.png`). This is the card critic's I2, queued as row 10-cue.
  - At Normal in the same box (list 123 px = 7.23em) the mask is gone on all four screens too, but a row straddles the
    foot on each, so a sign remains.
- The Gauntlet's line sends a critic's last finding to a queue row. This finding is wider than that row: it is a
  regression on two screens the step does not touch, found by the review, so it blocks here.
- EXPECTED: wherever rows are hidden below a list, something on screen says so, at every size and look, as on `main`.
- FIX (bounded; `Screen.svelte`, `theme/classes.ts`, `save-cards.spec.ts`, one settings journey): keep a foot sign in a
  short list. For example a shorter fade there (about 0.8em in place of 2.2em, so it covers no line of a card), or the
  list's room cut so the next row's top always shows. Add a check that fails today: in the example's 212 px box at
  Bigger text 2 with the letters, on Settings and on "Your saves" with rows hidden below, the list has a fade or a row
  straddles its foot. Row 10-cue closes with it.

**I2. On a small phone held sideways, every save card loses its picture.**
- UNIT: `packages/shell/src/features/saves-screen/SaveCard.svelte` (`short-box:hidden` on the picture box).
- REQUIREMENT: step 5's card (owner, D2: "a row, the picture on the left"); the feature map row "each save a card
  with its picture"; `REVIEW.md`, "A changed picture has the owner's approval".
- REASON: the code's note says "a game's 212 px box", but `short-box` is any box up to 24em tall
  (`styles/shell.css`). The device matrix's small phone (360 by 640) held sideways is 640 by 360, which is inside it.
- EVIDENCE: at 640 by 360 with the game filling the page, "Your saves" at Normal has three 74 px cards in a 222 px
  list. On `main` each shows its picture; on the pull request none does, and the dashed box of an empty slot is gone
  too (`report.json`: `main` cards `74P,74P,74P,69D`, pull request `74p,74p,74p,60d`;
  `pr-phone-sideways-640x360-en-text0-saves.png` beside `main-phone-sideways-640x360-en-text0-saves.png`). The same
  at Bigger text 2. At 844 by 390 and upright the pictures stay. No journey sees it: the picture cases run upright.
- EXPECTED: the picture steps aside only where the card cannot hold it, the 212 px box, and shows on a phone held
  sideways as it does on `main`.
- FIX (bounded; `SaveCard.svelte`, `save-cards.spec.ts`): use the screen's own short rule,
  `[@container(max-height:16em)]:hidden` (the one `Screen.svelte` and `List.svelte` already use; 212 px is under it and
  360 px is over it), in place of `short-box:hidden`. Add a check that fails today: at 640 by 360, bare, each card that
  has a picture shows it.

**I3. `## Reaches` leaves out callers of changed exported symbols.**
- UNIT: the pull request body.
- REQUIREMENT: `REVIEW.md`, Order 2 ("A caller left out is Important").
- EVIDENCE: Graphify lists 13 callers of `createSaves`; the body names two (`start.ts` `begin`, `session.test.ts`
  `make()`). Left out: core's `saves.test.ts`, `version.test.ts`, `remove.test.ts`, `played-and-picture.test.ts`,
  `checkpoint.test.ts`, `slow-motion.test.ts`, `systems.test.ts`, `take-press.test.ts`, `main-fixture.test.ts`,
  `store.test.ts` and `world.test.ts`. `importSlot`'s rule changed (damaged rows are left out) and its caller
  `saves-screen/files.ts` `createSaveFiles` is not named. The spec's own Reaches has them all. They did run
  (`pnpm test`, 1241 pass), so nothing is untested.
- FIX: add the callers to the body, before the last push (a body edit after it wipes the play link line).

## Nit

- **N1.** `make-host.ts` `saves()` calls `saves.playable()` once for each of the four slots, and each call parses every
  slot and its earlier key; `stateOf` and `read` then parse again. Call `playable()` once above the `map`.
- **N2.** `ask-first.ts` `earlierQuestion` reads the language from `document.documentElement.lang`, while the card
  beside it reads `$settings.language`. One source for both keeps the question's time and the card's time alike.
- **N3.** Core `remove` empties the earlier key first, then the slot. If the device refuses the second, the answer is
  "cannot" while the earlier save is already gone. Empty the slot first, or say so in the comment.

## What passed

- Criteria 1 to 4, read and run: a version above the game's is `newer` before its shape is checked; a step that throws
  is `damaged`; only a text that reads is moved to `:before`; a write reads the slot once; `restoreEarlier` fails with
  one plain problem when there is nothing to put back. `earlier.test.ts` and the `stateOf` table are in the 1241.
- Criteria 5 and 6, driven by finger in the 212 px box at three looks: Continue opens "Your saves"; the card reads
  "This save is damaged. An earlier save is kept."; the question reads "Autosave is damaged / Load the save from
  before it? Saved Today 5:10 AM" with "Load the earlier save" and "Not now" ("Guardado automático tiene daños /
  ¿Cargar la anterior? Hoy 5:10", "Cargarla", "Ahora no"); "Not now" changes no key; yes leaves the slot equal to the
  earlier text byte for byte, `:before` empty, and play at "Stars 4" (`drive.txt`).
- The asking helper's move: same words, order, main button and focus rule as before, read line by line.
- The changed checks are named in the body with why (budget rows, the layer list, the moved picture test, the config).
- Budgets and the layer list: CI's `budgets` job and `architecture.test.ts` pass.

## Edge cases

- Leaving mid-request: `earlier.test.ts` (a store that stops after its first set) ran here, PASS. The journey "a page
  reloaded while the question shows has changed nothing" is CI's: not settled, its browser pieces had not all ended.
- Slow or failed network: the two `earlier-save.spec.ts` journeys are CI's: not settled, for the same reason.
- The smallest phone: measured here. Upright PASS. Sideways and in the 212 px box FAIL (I1, I2).
- WebKit: cannot run here. CI's `tablet` profile runs `earlier-save` and `save-cards` in the browser pieces: not
  settled, for the same reason.

## CI at 6836700 (run 49723475342, read 05:12Z)

build, test, typecheck, lint, budgets, rules, plan, preview, private-names (2) and commit-authors (2): success.
browser 2, 3, 6, 7 and 10 of 10: success. browser 1, 4, 5, 8 and 9 of 10: still running. A PASS waits for all ten;
the recheck reads them again.
