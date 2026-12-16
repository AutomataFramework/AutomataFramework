6836700 FAIL: 3 important

- Task: the one review of step 10 S10-1 (Episodes and editions), pull request #234, lane 2
- Last commit: judged at 6836700 (claude/project-thread-lqmz5d); the measures ran on a build of a94b3b3, and
  6836700 is a94b3b3 plus a merge of `main` that touches neither `Screen.svelte` nor `SaveCard.svelte`
- Next step: the builder fixes I1 to I3 and messages this reviewer, which rechecks only the fix
- Open decisions: none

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
