# Step 5 Saves (S5-1), pull request #162: implementation audit 1

- Current task: review of pull request #162 at 0f09b76, done; waiting for the builder's fixes.
- Last commit: this audit file only (the reviewer changes nothing else).
- Next step: the S5-1d builder fixes I1 to I4, the coordinator handles I5; the same reviewer rechecks the fix diff.
- Open decisions: I5 is the owner's (approve the changed pictures); the `verify` skill's old pause list needs the
  owner's yes (a rules file).

**0f09b76 FAIL: 5 important**

Commit examined: 0f09b76de41340d948b84eaf9a82c683d68b1ef2 (branch `step-5-saves`, draft, lane 2). Written
2026-12-08 22:44 UTC. Judged against `docs/superpowers/specs/2026-12-08-step-5-saves-design.md` (criteria 1 to
13b, "Building S5-1 in parallel"), `CLAUDE.md`, the skills, `REVIEW.md` and `features.md` from `main`,
`owner-rules.md`, and the mockup (version 1796756667-f8ad).

## What was done

- Read: the spec, the whole diff (core, shell, template, test game, messages, journeys, tests, notes), the
  mockup's boards, the body's notes.
- Graphify (index at b837c1f, older than the head, so changed files were read from the checkout): callers of
  `createSaves`, `createSession`, `createNavigator`, `makeHost`, `savesInOrder`.
- Ran like a person: built the test game from 0f09b76 (`node scripts/preview.ts build`) and drove it in
  Chromium at 360x640 with touch, 810x1080 with touch and 1280x720 with keys and mouse; Spanish at the biggest
  text at each size and at 640x360.
- Not run here: unit tests, lint, typecheck, budgets (CI's results at this commit are below). WebKit and WebGPU
  were not driven here (no WebKit in this container; the renderer here was software WebGL). No real device.
- Pictures (57, three sizes): https://claude.ai/artifact/Gvx7YCdELTGpxBhGjK2o3t

## Findings

### I1

- UNIT: `packages/shell/tests/browser/saves.spec.ts`, the test named "11:".
- TAG: Important.
- REQUIREMENT: criterion 11 (the step that writes the Autosave stays inside its time); CLAUDE.md "a check is a
  test that fails by itself".
- REASON: the journey reads `stats().updateMs` two animation frames after the Autosave is written; the frame
  counter overwrites that number every frame, so it reads a later, idle frame and can never fail.
- EVIDENCE: over 20 checkpoints the journey's reading was 0.00 to 0.10 ms each time, while the frame that really
  wrote the Autosave took 8.50 ms (median) and 13.30 ms (worst) in the same run. The criterion itself holds
  here; its check does not measure it.
- EXPECTED: the test times the step or frame that wrote the save, and goes red if that step is made slow.
- FIX: in `saves.spec.ts` only: time the writing frame (for example wrap the frame callback, or read the stat
  inside the frame that wrote). Show it fail once with a slowed write.

### I2

- UNIT: the pull request body, `## Reaches`.
- TAG: Important.
- REQUIREMENT: `review` skill ("a caller left out is Important"); `REVIEW.md` lesson on the template's readers.
- REASON: the body leaves out the readers of the changed template and of the parts table, and the core tests
  that call `createSaves`.
- EVIDENCE: readers found and not listed: `scripts/check-line-budgets.ts`; `packages/tools/tests/lib/tools.ts`
  (`templateGame`) and `built-game.ts`; the tools check tests (start, check, layout, systems); the commands
  tests `plays.test.ts`, `starter.test.ts`, `play-world.test.ts`; `shot.spec.ts`; `tests/no-content.test.ts`;
  the newcomer journey; `tests/parts.ts` is read by `architecture.test.ts` and `check-line-budgets.ts`.
- EXPECTED: each is named under `## Reaches` with the run that covered it.
- FIX: the body only. Keep the preview link line and the last line "Requested by **McThayDT**".

### I3

- UNIT: `packages/shell/src/flow/navigate.ts` (`askFirst`) or the question's close in `Shell.svelte`.
- TAG: Important.
- REQUIREMENT: standing rule "focus is always visible"; criterion 13b by keys alone.
- REASON: when a shell question is closed without going on, keyboard focus falls to the page body.
- EVIDENCE: computer, keys only: pause, Load, on the Autosave card press Enter; the question opens with focus on
  "Keep playing"; press Escape; `document.activeElement` is `BODY` and no ring shows until a further arrow key.
  The same code answers "Keep it" and "Keep playing" on save-over, delete and leave.
- EXPECTED: focus returns to the card, bin or button that asked.
- FIX: put focus back on the asker when the question closes with no; `navigate.ts` and/or `Shell.svelte` only,
  inside the part budgets, with one assertion added to a journey in `saves.spec.ts`.

### I4

- UNIT: `packages/shell/tests/browser/saves.spec.ts`, the 13b journey.
- TAG: Important.
- REQUIREMENT: criterion 13b: the load and leave questions work "by touch, by keys alone and by pad".
- REASON: the 13b journey uses events and mouse clicks only. `shell.spec` covers Leave by touch and keys; nothing
  covers the pad, or the load question by keys or pad.
- EVIDENCE: the test's body; my own keys walk passed (ArrowRight to "Load", Enter loads; on leave, Escape stays
  on pause), so the product works by keys; the pad was not tried by anyone.
- EXPECTED: the journey answers both questions each way.
- FIX: in `saves.spec.ts` only: extend the existing `ways` loop: play a few ticks so Load asks, answer with
  `pressBy`, press Main menu the same way.

### I5

- UNIT: `docs/superpowers/history.md`, `## Approved screens`; the screens page.
- TAG: Important (a condition of the merge, not a code fault).
- REQUIREMENT: `visual-check`: changed pictures are approved by the owner on the screens page before the merge;
  the spec says the same for S5-1.
- REASON: there is no approval line for #162. The pictures include one departure from the mockup: over a screen
  the saving sign sits top right, where the mockup's "Pause, just after a Save" shows it bottom right.
- EVIDENCE: `history.md` holds one line, for #126. The reason for the move (the phone sheet has buttons bottom
  right; criterion 8 says the sign covers nothing) is only in a code comment. In play the sign is bottom right as
  drawn.
- EXPECTED: the owner sees the changed pictures, with the sign's place named, and the line is recorded.
- FIX: the coordinator's screens page and the owner's line; the pictures linked above can feed it. No code.

### Nits

- N1 `save-cards.spec.ts` `layoutProblems`: the overlap list uses `.save-row > button`, which matches only the
  bins, so card against card or bin is not measured. My own measure with every button found no overlap at any
  size.
- N2 `Host` gained `cannotKeep`, `playSaved`, `saveInto`, `load`, `deleteSave`, which no Svelte part uses, and
  `deleteSave` deletes without the question. Trim or document when `host.ts` is next touched.
- N3 `docs/superpowers/flaky/` record for the page.spec loading bar: its `Cause:` does not name one of the four
  causes (it is a race).
- N4 The test game's flow lost its own question on Main menu, so `leave()`'s "the flow has its own question"
  branch has no journey.
- N5 The `verify` skill still lists the old pause buttons (the builder flagged it; a rules file, so the owner's
  yes is needed).
- N6 Spanish, biggest text, 360 wide: "Guardado automático" breaks inside the word ("Guardad / o / automáti /
  co"). Nothing is cut off or overlaps; it reads poorly. Let the picture shrink or the title break at the space.
- N7 Computer, "Your saves": an empty card under the mouse grows a little (509 wide against 502) though it
  cannot be pressed.

## Checked and found right

- Edits outside each part's row: `tests/scripts/check-line-budgets.test.ts` follows the 14 rows; the `@source`
  line in `shell.css` is needed for the new parts' styles; `save-cards.spec.ts` test 8's round reset;
  `sign.ts`'s dropped exports; the access journey's `ask-yes` step; the `page.spec` loading-bar fix with its
  flaky record.
- Design calls: no bins on "Save your game" matches the mockup's "Save: pick a slot"; the sign in play is bottom
  right and covers nothing (phone 308,588; tablet 758,1028; computer 1228,668).
- D1, D2, D5, D6, D7: Save and Load from pause; Autosave first; a bin with a question on each save; only the
  Autosave is written by the game (at a star, on the next episode, when the page is hidden); pause writes
  nothing; a new game takes no slot.
- The sign shows 348 to 352 ms at 20 checkpoints and by hand; two saves 200 ms apart show one sign of 562 ms.
- Words match the spec's Words table in English and Spanish; each question opens with focus on the safe answer.
- Core keeps its boundary (picture checked in core, `played` not in state, one synchronous save step).
- Budgets: play 648/650, start 680/700, saves 342/350.

## Looks apart

Play at 0.5 s and 3.5 s, all three sizes: "Stars 0 Time 6" then "Stars 0 Time 3"; the picture changed and every
number was read at both. Pictures 02 and 03 of each size on the page linked above.

## Edge cases

- Leaving mid-request: there is no network request; hiding the page in play writes the Autosave in one
  synchronous step, and a reload then offers Continue with that save.
- Slow or failed network: none is used; when storage refuses, the "can't keep saves" notice shows (journey in
  `saves.spec.ts`, green in CI; not forced by hand here).
- Smallest phone: 360x640 and 640x360, English and Spanish biggest text: no overlap, nothing cut off, every
  button reachable (held sideways, the pause panel scrolls); bins 48x92. See N6.
- WebKit: not driven here; covered by CI jobs "browser 1 of 6" to "browser 6 of 6" and "browser-all" (the tablet
  profile runs WebKit), all green at 0f09b76.

## CI at 0f09b76 (run 48174010743)

gate success; browser-all success; browser 1 of 6 to 6 of 6 success (six jobs); test success; budgets success;
typecheck success; build success; lint success; rules success; plan success; private-names success;
commit-authors success; preview success. One earlier run (48174010845) of private-names and commit-authors
shows cancelled: it was replaced by run 48174021003, where both passed; its log was not read.
