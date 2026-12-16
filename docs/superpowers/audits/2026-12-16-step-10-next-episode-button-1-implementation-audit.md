3e64884 PASS

- Task: review of Framework #238 (step 10 design round I2, fix A), lane 2; the narrow third look the coordinator agreed.
- Last commit judged: 3e64884 on `claude/project-thread-n4uj8q` (base main 6fe6b5d). Written 09:51 UTC 2026-12-16.
- Next step: the builder cherry-picks this file and queues the merge; the design round takes its last look.
- Open decisions: none. For the owner's screens page: the refusal's new words, "Not in your edition.".

## Recheck at 3e64884

Old line: `eb0adbc FAIL: 1 important`. Read: the fix diff eb0adbc..3e64884 (`Screen.svelte`, `episodes.spec.ts`, this
audit).

- **I3 fixed.** `node scripts/check-line-budgets.ts` at 3e64884: "shell/screens 599 of 600". No budget changed.
  `Screen.svelte`'s pin is the same rule on two lines (`lists`, then `pinned`): a list screen pins its main button,
  else the button that says `pinned: true`. `tests/scripts/check-line-budgets.test.ts` and the next-episode unit
  tests: 18 pass, 0 fail here.
- A miss of round 2, found by CI, not by this review: at eb0adbc `browser 9 of 10` was still running when the audit
  was written, and it then failed `episodes.spec.ts` line 110, which looked for the old refusal words. The case now
  looks for "Not in your edition."; the body names it under "Changed checks" and adds the file to Reaches.
- CI at 3e64884, run 49766611827, read 09:51 UTC, every job ended: private-names, rules, plan, commit-authors,
  budgets, build, typecheck, lint, test, browser 1 to 10 of 10, browser-all and gate, all success. WebKit (the tablet
  profile) ran in those ten browser jobs. Workflows `preview` (49766611993) and `commit-authors` (49766611987):
  success. The body ends "Requested by **McThayDT**".
- Edge cases stand as measured at eb0adbc below: the diff since changes no behaviour (the same pin rule, one test's
  words).
- Still open, never blocking: N2 (the splash says a text item's words without `fills`), and what the body leaves for
  row 10-cue on the upright 360 by 203 picture.

## Recheck at eb0adbc

Old line: `d210fad FAIL: 2 important`. Read: the fix diff d210fad..eb0adbc (16 files, one of them this audit).

- **I1 fixed.** Measured on a build of eb0adbc at 640 by 212, Bigger text 2, letters: list 48 to 151 with 107 px of
  words (4 px over, inside the list's 6 px foot room, no "more" mark). Standard, English: "Next episode: Episode 2:
  More stars" 52 to 110, "Not in your edition." 116 to 145, Main menu 157 to 201. Spanish the same boxes ("No está
  en tu edición."). Coming soon in both languages: reason 116 to 145. Every line whole, nothing to scroll. The body's
  "Left for row 10-cue" now says what stays on the upright 360 by 203 picture (measured: en reason 141 to 170 in a
  list ending 142; es name 76 to 162 and reason below; a finger scrolls, keys do not). The new words are plain. They
  are new copy the owner has not seen: one for the screens page.
- **I2 fixed.** `lone` is gone; a button says `pinned: true` and only `nextEpisodeScreen` writes it. The starter's
  no-save menu measures the same as main to the pixel at all five sizes (640 by 212 card 36 to 176, button 124 to
  168; 1280 by 720 card 239 to 481, button 386 to 463). The open screen (Play next episode with Main menu) keeps both
  buttons in the list. Reaches is corrected. A unit case holds the pin to the lone Main menu.
- N1, N3, N4 done. N2 stands as a nit.

### I3

UNIT: `packages/shell/src/features/screens/` (the shell's "screens" part).
TAG: Important.
REQUIREMENT: `REVIEW.md` standing rules, "Line budgets hold"; the `budgets` and `test` CI jobs.
REASON: the fix took the part two lines over its budget, so CI is red at eb0adbc.
EVIDENCE: `node scripts/check-line-budgets.ts` at eb0adbc: "shell/screens is over its budget: 602 lines, the most is
600." `pnpm test` at eb0adbc: 1242 pass, 1 fail (`tests/scripts/check-line-budgets.test.ts`, "the real repo is under
every budget"). CI run 49764249380: `budgets` failure, `test` failure. At d210fad both were green.
EXPECTED: the part is at or under 600 lines and both jobs are green.
FIX: take two lines out of the part. The fix added them in `Screen.svelte` (the pin's `$derived` on five lines, the
pinned `div` on three) and `formats.ts`. No budget change: a budget is the owner's. Files: `Screen.svelte`,
`formats.ts`.

CI at eb0adbc, run 49764249380, read 09:33 UTC: commit-authors, private-names, plan, rules, lint, build and
typecheck success; `budgets` and `test` failure (I3, the same one test); browser 1 to 10 of 10 still running, so the
journeys and WebKit are not yet judged at this head. Workflows `preview` (49764249300) and `commit-authors`
(49764249456): success. Here: `pnpm lint` and `pnpm typecheck` pass. Edge cases on the eb0adbc build, 360 by 640,
Spanish, touch: with the network cut the screen draws all its words and asks for nothing (PASS); Main menu tapped
twice fast opens the leave question once, and "Salir" lands on the menu (PASS).

## Round 1 at d210fad

# Review: keep the next-episode screen's Main menu whole at Bigger text 2

Reviewer: Fable 5.2, medium. Read from main: `REVIEW.md`, `docs/superpowers/features.md`. Then the body's criteria,
`## Reaches` and the diff 6fe6b5d...d210fad (18 files). Graphify (index de83a0f) for callers; the files since by hand.

## What ran

- `pnpm lint`, `pnpm typecheck`, `pnpm test` at d210fad in this container: all pass (1242 unit tests, 0 fail).
- The 8 new "10-d I2" journeys did not start here (the container's Chromium is not Playwright 1.65.1's build), so that
  run does not count. CI ran them: see "CI".
- Both builds (`scripts/preview.ts build`, main 6fe6b5d and d210fad) served side by side and driven with the
  container's own Playwright Chromium: the next-episode screens (Standard refusal, Coming soon, the open one) in
  English and Spanish, at Normal and at Bigger text 2 with the letters, at 640 by 212, 360 by 203, 360 by 640, 768 by
  1024 and 1280 by 720; and the starter's menu with no save. Every box below is measured from the page
  (left, top, right, bottom in px). Scripts, both measure files and the pictures: project files
  `step-10-slice-end/fix-a-review/`.

## Criteria

1. Main menu whole, on one line, out of the fade, and a tap lands on it (box and upright picture, en and es, both
   reasons): **met.** Measured here at 640 by 212: button 157 to 201 in a card ending 212 (main: 187 to 231, cut by
   19 px). At 360 by 203: 148 to 192 in 203 (main: 240 to 284, wholly out of view). CI's 8 cases pass.
2. "Next episode: <name>" is one item, with a `{name}` gap in six languages: **met** (`next-episode.test.ts`, inside the 1242 that pass).
3. Reached journeys, lint, typecheck and unit tests pass: **met** as far as the body's Reaches goes; see I2.

## Findings

### I1

UNIT: `packages/shell/src/features/next-episode/next-episode.ts` with `Screen.svelte`'s pin.
TAG: Important.
REQUIREMENT: `REVIEW.md` Lessons, a shell screen in the 212 px box at Bigger text 2, the letters, English and Spanish:
"every part whole inside each box that clips it". Standing rules: the drunk-grandma test; keyboard alone.
REASON: the fix moves the cut from the button to the words. In the example's box on Standard the reason now stops
mid-sentence, and keys cannot bring the rest up. On main that line was whole there.
EVIDENCE: 640 by 212, Bigger text 2, letters, Standard, d210fad. The list is 48 to 151 (103 px tall, 136 px of words).
English: "This episode isn't in your edition of the game." is 116 to 174, so the box shows "This episode isn't in
your" and hides "edition of the game." (picture `pr-next-640x212-standard-en-big2.png`). Spanish the same (116 to
174). Arrow down and arrow up leave the list at scroll 0: the only thing that takes focus is the pinned button. On
main the same line was 123 to 180 inside a list ending 211: whole. At 360 by 203 in Spanish the name line itself is
now cut (76 to 162 in a list ending 142: "Siguiente episodio: Episodio 2: Más", with "estrellas" hidden) and the
reason is wholly below; on main the name was whole there. The body's "What that leaves" names only the upright
picture's reason line, not the box, and not the cut name. One more fact: at Bigger text 2 the joined line still
takes two lines in both languages ("...More" / "stars"), the same two lines main had, so joining it frees nothing at
the judged size; the pin does all the work.
EXPECTED: in the 640 by 212 box at Bigger text 2 with the letters, in English and Spanish, on the Standard refusal and
on Coming soon, every line of words is whole above a whole Main menu, with no scroll. On the upright 360 by 203
picture what cannot fit is reachable (a finger scrolls it today) and the body says exactly what is left for row
10-cue.
FIX: one bounded way, the builder's choice: a shorter reason that fits one line at that size (Coming soon already
fits: 58 + 6 + 29 = 93 px in a 103 px list), or the short box's list gaps, or keys that scroll the words while the
pinned button holds focus. Add to the "10-d I2" cases a measure that every `p` in the list is whole in the 640 by
212 box. Files: `packages/shell/messages/*.json` with `compiled/messages/`, or `Screen.svelte`;
`small-screens.spec.ts`; the body.

### I2

UNIT: `packages/shell/src/features/screens/Screen.svelte` (`lone`), and the body's `## Reaches`.
TAG: Important.
REQUIREMENT: `REVIEW.md` Order 2 (what the change reaches is listed, and its tests ran). The step 10 review's own
lesson (79dce23, I1: a shared screen rule spread to Settings and Accessibility).
REASON: Reaches says the only shipped screen with one top-level button that is main is this one. That is not so. The
rule counts buttons after `when` hides some, so it also pins the starter's first screen, and no test looks at any of
them.
EVIDENCE: screens the new rule pins: `packages/create-automata/template/public/screens/menu.json` with no save
("Continue" is `when: has-save`, so "New game" is alone), Examples `save-and-come-back` and `music-and-sounds`
`menu.json` the same way, Examples `open-a-window` `pause.json` (one button, no words), and this screen's
"no more episodes" form. The test game's menu has four buttons, so no Framework journey draws a pinned lone button
but the 8 new cases. Measured on the starter's menu, no save, Normal text, main then d210fad: 360 by 640 card top 344
then 338 and the words 7 px higher; 768 by 1024 button 490 to 550 then 492 to 552; 1280 by 720 card 183 to 425 then
179 to 429, the space between words and button 8 px then 18 px. Small moves, nothing cut. But with the "no graphics
card" notice up at 640 by 212 and Bigger text 2, the how-to line is squeezed into a 14 px strip (list 48 to 62 for 58
px of words: unreadable slices of letters) and the button ends 2 px under its card (112 against 110); on main there
the words were whole and the button was the hidden one (pictures `pr-` and `main-starter-menu-640x212-big2.png`).
Examples take this at the next pin bump (#91).
EXPECTED: either the pin reaches only the screen it was made for, or Reaches lists every screen it reaches and a check
holds each kind (a lone main button under words; a lone main button with no words).
FIX: one of two. (a) Scope it: the next-episode screen asks for the pin itself and `lone` goes, so no other screen
moves. (b) Keep the rule: correct Reaches with the five screens above, and add a case on the starter's no-save menu
(or a fixture screen like it) at the three device sizes and the 212 px box: button whole in its card, words whole
when no notice is up. Files: `Screen.svelte`, `formats.ts` and `next-episode.ts` for (a); `small-screens.spec.ts`
or the starter's journey for (b); the body.

### Nits

- N1 `next-episode.ts` line 18 and the first "What it does" bullet say one line; at Bigger text 2 it is two (see I1).
- N2 `Screen.svelte` lines 170 and 179 (the splash) say a text item's words without its `fills`; the format lets any
  text item carry them. Nothing ships one. Fix when the file is next touched.
- N3 the new cases judge "out of the fade" by `node.closest('.items')`, a fact about the markup, not the pixels (the
  step 10 retrospective's lesson). The rest of the case measures boxes, so it holds today.
- N4 the 640 by 212 verify picture in project files `fix-a/next-640x212.png` is covered by the notice, so the cut in
  I1 was never in a picture the builder looked at. Close the notice before a shot.

## Edge cases

- Leaving mid-request: PASS. On d210fad at 360 by 640, Spanish, touch: Main menu tapped twice fast from the next
  screen; the first tap lands on the menu, the second finds no button. The screen makes no request (next line).
- Slow or failed network: PASS. Network cut after play began, then win and next: the screen drew all its words
  ("Siguiente episodio: Episodio 2: Más estrellas", the reason, "Menú principal") and asked for nothing (0 requests).
- The smallest phone: 360 by 640 PASS (all words and the button whole, en and es, both reasons). 360 by 203 and the
  640 by 212 box: the button PASS, the words FAIL (I1).
- WebKit: not runnable here. CI run 49757912777 at d210fad ran it in its `browser N of 10` jobs (the tablet
  profile): all ten green.

## CI

Run 49757912777 at d210fad, read 09:07 UTC: commit-authors, rules, plan, private-names, lint, typecheck, budgets,
test, build and browser 1 to 10 of 10 all success; `browser-all` (the gate over the ten) still running when read.
Workflows `preview` (49757912373) and `commit-authors` (49757912636): success. None red, so no log to read. The
verdict does not rest on CI: it is FAIL on I1 and I2.

## Standing rules

Identity: both commits by McThayDT, each with a `Checked:` line; the body ends "Requested by **McThayDT**". No
private name. Changed checks are named in the body with why (`next-episode.test.ts`, three cases). No golden moved.
Line budgets: CI `budgets` green. Keyboard: focus lands on the pinned button on every size measured; the ring shows in the 640 by 212 and 360 by 203 pictures.
