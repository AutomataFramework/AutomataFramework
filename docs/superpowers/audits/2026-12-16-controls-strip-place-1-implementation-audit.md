82adba4 PASS

- Current task: the lane 2 review of pull request #248 (queue row 10c-strip: a game says where its controls strip
  goes), and the recheck of its fix commit 82adba4. Done.
- Last commit: this file only, on Framework branch `claude/project-thread-t9233d`.
- Next step: the builder cherry-picks this file; after the merge and the npm `preview` publish, the Examples pin
  bump that moves One more episode's pane between the game and the strip (criterion 6, Examples #100's thread).
- Open decisions: none.

# Pull request #248: a game says where its controls strip goes, implementation review

Written 2026-12-16 20:18 UTC. Reviewer: Fable 5.2, medium. Lane 2 (`packages/shell/`).

Read from `main` 9e806b4: `REVIEW.md`, `docs/superpowers/features.md`. Judged against the pull request's body
(the request, owner card 2026-12-16 19:28 UTC, and its acceptance criteria) at head 0cd776d, one commit: author and
committer McThayDT, a `Checked:` line, no attribution lines.

## The diff (4 files, 62 lines added, 18 removed)

- `start/start.ts`: `StartOptions.strip?: HTMLElement`, passed on as `into`. The no-edition mistake is the same
  words in fewer lines (file, line, message and fix unchanged), which holds the start part at 700 of 700.
- `strip/strip.ts` `openControlsBanner`: with `into`, the holder is appended there with no position of its own,
  the width is read from `into`, the room is endless so the strip always shows, the box's `bottom` is not set, and
  the size watcher looks at `into`.
- Test game: `?strip` adds a 60 px pane and then the strip's place to the page, after the game's part.
- `controls-banner.spec.ts`: one new case, "10c-strip". No existing test, golden or `verify` step is changed.

One option, one branch in one function, nothing repeated and nothing built ahead of its user (the pin bump is the
user). The page decides where the strip goes and the shell only draws it there: the concerns stay apart.

## The default (no `strip` option) changes nothing

Read line by line with `into` undefined: `body` is `root === document.body` as before; the holder gets the same
`cssText` and is appended to `root`; `sized` is the document or `root` as before; `room` is that height less the
bar; `box.style.bottom` is set as before; the window listener or the `ResizeObserver` on `root` as before. Measured
at the head with `?inside` and no `strip` (small phone): holder style
`position: absolute; left: 0px; right: 0px; bottom: 0px; z-index: 20`, the holder inside the game's part, the box's
`bottom` 96 px, the strip 300 by 96 at the part's bottom. Every existing case of `controls-banner.spec.ts` passes
unchanged here and in CI.

## Acceptance criteria

1. The strip is in the named place, under the pane, none in the root: PASS. Case "10c-strip" passes at the head on
   the small phone and the computer here. With `into: options.strip` taken out of `start.ts` it fails on the small
   phone: "Locator: body > div:nth-child(3) .automata-controls-banner, Expected: 1, Received: 0", the red the body
   names for 9e806b4.
2. The game's box is not lifted: PASS. With `if (!into)` taken off the `box.style.bottom` line the same case fails:
   the box is 304 px tall against the part's 400. Put back, it passes. The check can fail by itself.
3. Fixed height, and the place grows to hold it: PASS. 96 px in a 300 px place, and the place is 96 px tall. Beyond
   the criterion: the place made 1000 px wide gives a 64 px strip, and 300 px again gives 96, so the strip follows
   its own place's width; the game's box stays 300 by 400 throughout and the two never meet.
4. A game that does not pass `strip` is as before: PASS (see above). `controls-banner.spec.ts` here at 0cd776d,
   small phone and computer: 35 passed, 21 skipped, as the body says.
5. Lint, typecheck, unit tests, budgets: PASS, read from CI (below).
6. The Examples pin bump: not in this pull request by its own words (after the merge and the publish). Not judged.

Both guard changes were made by hand in the checkout and put back; `git status` was clean before this file.

## Reaches

Graphify (Framework graph at de83a0f, older than the head; the checkout was read too): `openControlsBanner` is
called only by `begin()` in `start/start.ts`, as the body lists. `StartOptions` is exported from `src/index.ts`; the
new field is optional, so no caller of `startGame` changes. `bannerHolder` and `onStrip` are untouched: a press on
the strip is still told apart by `holder.contains`, wherever the holder sits, and the device watcher listens on the
window. The letters variable is set on `:root`, so the strip keeps its font outside the game's part (read at the
head: "Noto Sans", "Noto Sans JP", "Noto Sans SC", "Noto Sans KR", then the system's). The tests listed ran: the
whole browser suite in CI (mode all).

Feature map: every strip journey on it (lines 360 to 376, and 44, 154, 156) keeps its test and passes.

## Driven by hand at the head (`?inside&strip`, throwaway script, not committed)

- Touch, 360 by 640: the strip opens on the Touch slide; a tap on Next goes to Gamepad and the device stays touch.
- Keys alone, 1280 by 720: one Tab lands on Previous with a solid focus outline; the left arrow goes from Keyboard
  and mouse to Gamepad; the device stays keys.
- The hints read whole: "Use the buttons on the screen", "Move L Jump A Pause", "Move Arrows or Two-finger scroll
  Jump Space or Right click Pause Esc".

## Edge cases

- Leaving mid-request: the change asks for nothing and waits on nothing; the strip is placed once, after loading,
  as before. Cannot happen here. PASS.
- Slow or failed network: no new request. The strip opens from the same point of `begin()` as on `main`. PASS.
- The smallest phone: "10c-strip" and the whole strip file on the small-phone profile (360 by 640), here and in CI.
  PASS.
- WebKit: none in this container. CI's tablet profile (iPad, WebKit) has `controls-banner` in its list and ran in
  run 49892880677, where `browser-all` says "All 1610 browser tests ran once across 10 pieces (20 reports). Mode
  all"; every piece is green. PASS.

Not done: real devices, a gamepad, the top bar's Full screen with the strip outside the root. Assumed to pass, not
tested. No picture is compared with the mockup here: the default look does not change and the preview game shows no
strip; the pane between the game and the strip is judged against the approved board on the pin bump.

## CI at 0cd776d (runs 49892880677, 49892880537, 49892880488)

All ended, all green: plan, rules, private-names (2), commit-authors (2), lint, typecheck, test, build, budgets,
preview, browser 1 to 10 of 10, browser-all, gate. The selector ran everything ("main.ts is neither source nor a
test helper, so its reach is unknown").

## Findings

No Important finding.

- UNIT: `docs/superpowers/features.md`. TAG: Nit. REQUIREMENT: the feature map lists a journey with its test.
  REASON: "a game says where its strip goes" has a journey case and no line. EVIDENCE: the diff touches no map
  line. EXPECTED: one line naming `controls-banner.spec.ts` "10c-strip: a game that says where the strip goes has
  it there, under its pane, and keeps its whole part". FIX: add it when the map is next touched; that file only.
- UNIT: `start/start.ts`, the `strip` comment. TAG: Nit. REQUIREMENT: nothing that needs explaining. REASON: the
  option only makes sense for a game in a part of the page (`root` given). With the whole page as `root` the game's
  box covers the page and a strip in the page's flow sits under it; and the top bar's Full screen takes `root`
  only, so a strip placed outside `root` is not in the full screen. Neither is said. EVIDENCE: `openBox(root)` and
  `createFullscreen(root === document.body ? document.documentElement : root)` in `begin()`; the test game's
  `?strip` is only run with `?inside`. EXPECTED: the comment says the place is outside the game's part and so
  outside its full screen. FIX: one sentence in the comment when the file is next touched (the part is at its 700
  lines, so within the comment's line); the pin bump's builder checks Full screen on the example.
- UNIT: `docs/superpowers/queue.md`. TAG: Nit. REASON: the body and the commit name queue row "10c-strip"; no such
  row is in `queue.md` at the head or on `main`. EVIDENCE: no match for "10c-strip" in the file. EXPECTED: the row,
  with its merge noted. FIX: the coordinator's next notes pull request; that file only.

## Recheck at 82adba4

The line before: `0cd776d PASS`. Written 2026-12-16 21:05 UTC, same reviewer. Only the fix commit 82adba4 was read
(48ed61e between them is this file, cherry-picked). Author and committer McThayDT, a `Checked:` line.

Why it is here: the merge queue's run for #248 (49897387721, browser 2 of 10, computer) failed `cues.spec.ts:49`,
last said "Language". Recorded in `docs/superpowers/flaky/2026-12-16-cues-press-before-first-frame.md` with a
`Cause:` (a race, two of them in the product) and a `Closed:` line; not retried. It blocked the merge, so fixing it
here keeps to the request.

### The fix

- `screen-focus/screen-focus.ts` (new part, 20 lines of 50, below `navigate` in the layer list): `focusDrawnScreen`
  is `focusScreen`'s old body, moved whole, plus one guard: when the focus has moved since the screen opened and is
  on a part inside `.view`, it is left there. `navigate.ts` notes `document.activeElement` when a screen opens and
  calls it. A focus that did not move, or that sits outside the view (the page's body after the old screen's part
  went away, the strip), still gets the kept button or the first part, as before.
- `narrate.ts`: `drawing` is true from `opened()` to the screen's first frame. A focus in that time reads the title
  from the page and says it with the part; the frame's own read then stands down, so the title is not said again.
- `architecture.test.ts`, `check-line-budgets.test.ts` and `tests/parts.ts` gain the new part's name; nothing else in
  them moves.

### Checked by me at 82adba4

- Both new `cues.spec.ts` cases go red on the old code (0cd776d's `navigate.ts` and `narrate.ts` put in the tree):
  "Expected value: [Language. Español, en]" with "Español" then "Language. English, chosen" said, and "Expected
  pattern: ¿Seguir en Español?..., Received string: Language", the merge queue's own words. Put back, both pass.
- The raced case and the two new ones, eight times each on the computer: 24 passed.
- `cues`, `menus` and `back` on the computer and the small phone: 29 passed, 9 skipped.
- A keys-only walk with Read menus out loud on (throwaway script): splash, menu, Settings, Language with a second
  key at once, back twice, New game, pause, down to Main menu, the leave question, Leave. The focus after each key
  and all 18 lines said are the same on the old code and at 82adba4 ("Test Game. New game", "Settings. Language,
  English", "Language. English, chosen", "Paused. Resume" and so on): each title once, with its first part, and
  the button given back on the way back ("Test Game. Settings").

### Edge cases

- Leaving mid-request: the fix is this case's own (a press before a screen's first frame). The two new cases. PASS.
- Slow or failed network: nothing is asked over the network. Cannot happen here. PASS.
- The smallest phone: the touch profiles skip the keys-only cases by design; `cues`, `menus` and `back` pass on the
  small phone here and in CI. PASS.
- WebKit: none here; CI's tablet profile ran its whole list green in run 49901801392. The two new cases are skipped
  there with the other keys-only cases (the tablet is a touch profile), so the fix is seen in Chromium only.
  Assumed to pass in WebKit, not tested.

### CI at 82adba4 (runs 49901801392, 49901903207, 49901801450)

All ended and green: plan, rules, private-names, commit-authors, lint, typecheck, test, build, budgets, preview,
browser 1 to 10 of 10, browser-all, gate. Two side jobs read "cancelled" (private-names in 49901846259,
commit-authors in 49901801302): "Canceling since a higher priority waiting request for commit-authors-248 exists";
each ran green in a later run. Graphify's own check is neutral (its plan's cap), not a CI job.

### Findings at 82adba4

No Important finding. The three nits above stand, and:

- UNIT: the pull request's body. TAG: Nit. REQUIREMENT: a changed existing test is named in the body with why
  (`build`). REASON: `packages/shell/tests/architecture.test.ts` and `tests/scripts/check-line-budgets.test.ts`
  changed (the new part's name, fifty-two rows to fifty-three); the body says only "the three shell-part tests
  re-run green". EVIDENCE: the body's "Checks". EXPECTED: one line naming the two files and why. FIX: the body, when
  it is next edited (mind the preview link line).
- UNIT: `docs/superpowers/features.md`. TAG: Nit. REASON: the two new cues cases have no line. FIX: with the
  "10c-strip" line, when the map is next touched.
- UNIT: `access/narrate.ts`. TAG: Nit. REASON: a focus that lands after `opened()` but before the new screen is in
  the page would read the old screen's title and stand the new one down. I could not make it happen: the walk's
  leave question (focus given back as the menu opens) says "Test Game. New game". FIX: none asked; a case for it if
  the file is next touched.
