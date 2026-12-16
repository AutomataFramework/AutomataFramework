01bf71d PASS

# Step 9 Content files: design round (slice-end row 9-d)

- Current task: design round for step 9 Content files, last look, written 2026-12-16 03:03 UTC (Fable 5.2, medium).
  The first look is kept below as written on 2026-12-16 02:33 UTC.
- Last commit: this file only, on `claude/project-thread-hx1ek6` (first look `4fd4914`, cut from `1e54b02`).
- Next step: none of the reviewer's. Queue rows for the nits and S1.
- Open decisions: none of the reviewer's. Three looks for the owner under "For the owner".

Last look: **01bf71d PASS** (Framework draft #229's head). First look: **1e54b02 FAIL: 2 important** (both Framework). One more Important, S1, is the Site's and is already a
queued Site row; it is not in the count because the Site's core examples are not live yet (owner, 2026-12-09 16:08).

## What was judged

| Repo | Commit | Where it was looked at |
| --- | --- | --- |
| Framework | `1e54b02` (main, holds #217) | the test game on a Vite dev server (the mistake card is dev only) |
| Examples | `13c5294` (#87's merge) | `change-it-live` on the Examples preview |
| Site | `a6722d6` (#177's merge) | the home page's "Change it live" row on the Site preview (main) |

Bar: the approved mockup https://claude.ai/artifact/Npx9wMqGZxuxMDLC9A6pWY (boards 1 to 3), the spec
`docs/superpowers/specs/2026-12-09-step-9-content-files-design.md`, `REVIEW.md` (a word cut is Important), the
drunk-grandma test and the owner's rules.

Shot with Playwright's Chromium (no WebKit in the container: WebKit is assumed to pass, not tested). Sizes: small
phone 360x640, the phone held sideways 640x360, tablet 810x1080, computer 1280x720, and the 640x212 box for the
test game (the example's own shell is that box inside the sideways phone). English and Japanese at Normal text.
220 pictures, every one looked at, plus measure logs: `/mnt/project-files/step-9-slice-end/design-round/`
(`shots/ex-*`, `shots/dev-*`, `shots/site-*`, `shots/log-*.json`, contact sheets in `sheets/`, scripts in `scripts/`).

What did not run, said plainly:

- Bigger text, dyslexia letters and the colour palettes were not shot. Spanish, Portuguese, Chinese and Korean were
  not shot, except the loading word in Spanish and Korean (I1).
- The mistake card and the loading tip were shot on the shell's test game (`tests/fixtures`) run by the Vite plugin,
  with a page file that lists two tips and Japanese tip words of my own, not on a `create-automata` starter.
- The typed mistakes were typed by a program that leaves the caret at the end, so on the phone the marked line is
  out of view in pictures 09 to 12. The pane only brings the line into view on a pick; that is the script, no finding.
- One example load on the phone timed out once (60 s waiting for the game) and did not happen again on the reruns.

## Looks apart

| Screen | 0.5 s | 3.5 s | Moved |
| --- | --- | --- | --- |
| Example play (all sizes, en + ja) | Stars 0 / 3, square at 332,137 | Stars 1 / 3, square at 441,59 | yes |
| Example with a mistake shown | ticks 352 | ticks 376 | yes, the game runs on |
| Test game under the mistake card | Time 60, ticks 56 | Time 57, ticks 239 | yes |
| Loading screen with a tip | bar 86 px | bar 93 px | yes |

Pictures: `ex-*-03-play-0.5s` and `-04-play-3.5s`; `dev-*-01` and `-02` (loading); `dev-*-03` and `-04` (card).

## Important

### I1 (Framework): "Loading" stays English for Japanese, Chinese and Korean players

- What is wrong: the loading screen's word is not in the player's language when the language is one whose words come
  in a later file.
- Evidence: test game, language Japanese, all five sizes: "Loading" in English over a Japanese tip
  (`dev-*-ja-01-loading-0.5s`, `-02-loading-3.5s`). On the built example with the fonts held back 5 s the word read
  at 0.5 s and 3.5 s: Spanish "Loading" then "Cargando"; Japanese "Loading", "Loading"; Korean "Loading", "Loading"
  (`ex-phone-{es,ja,ko}-00-loading-word-3.5s.png`). Cause: `packages/shell/src/start.ts` calls `dress(loading)` once,
  before `languages.ready()`, and never again.
- Expected: step 7's six languages; the loading screen now carries a sentence (the tip), so a player reads it.
- Bounded fix: dress the loading screen again once the language's words are in (same call, after
  `languages.ready()`), and add a `loading-tip.spec.ts` case that reads the word and the tip in Japanese.

### I2 (Framework): on an upright small phone the mistake card sits over the game

- What is wrong: at 360x640 the card is lifted above the Jump pad and lands on the picture.
- Evidence: picture at y 219 to 422; card at 8,265, 344x128 for the shortest sentence. It covers 63% of the
  picture's height (a word for a number), 73% (no comma) and 86% (the id sentence); Japanese 73 / 83 / 86%
  (`dev-phone-*-03` to `-06`, `log-dev-phone-*.json`). Elsewhere it is as drawn: computer 18 to 23%, tablet 0%
  (under the picture), the 212 box 49 to 65% between the pads, as board 2 shows.
- Expected: board 2's phone drawing puts the card under the picture, with the words "The card stays at the bottom
  so the game stays in view". The change is live so the maker can watch it land.
- Bounded fix: in `MistakeCard.svelte`, when the box is upright and the pads are shown, put the card where the
  picture is not (the free band above the picture, y 76 to 219 here, or between the picture and the pads), and add
  a `live-content.spec.ts` case at 360x640 that asserts the card covers less than a third of the canvas.

## Important, already queued (Site)

### S1 (Site): the row's frame squeezes or hides the file pane

- Evidence, frame sizes on the row page: 360 phone 310x322, the pane is not shown at all (17 px under the fold);
  390 phone 340x339, pane 105 px, drop-down reads "Caln", the "All good" words run eight lines; tablet 512x436, pane
  159 px, drop-down "Calm nigh", every file line cut; computer 662x520, pane 205 px, "One with a mista", lines cut at
  `"colour": "` (`site-*-02` to `-06`). The row's line says "type in its file" (review note N1).
- Judgement: Important (words cut, `REVIEW.md`), N1 and P2 are the same finding. It is the held Site row "Small
  phone: the examples frame"; that row should now say every size, since the tablet and computer frames cut words
  too. Not a step 9 blocker while the core examples are not live. "Play full screen" shows the example whole.

## Known notes, judged

- Top bar spans only the game column when the pane is beside the game (377 of 640, 883 of 1280): **nit**. Board 1
  draws it full width; as built the pane gains 52 px of height. One look for the owner.
- Core's sentence for an id that does not match: **nit, with its Framework row**. `Line 3: content/level.json says
  it is "level" "other", but automata.json lists it as "level" "level". Make the "id" and "kind" ...` is hard to
  follow, runs 5 to 8 lines in the pane, shrinks the text box to 2 or 3 lines on the phone, and in Japanese on the
  phone ends 2 px under the view. Suggested: `The "id" here is "other", but automata.json calls this file "level".
  Change one so they match.`
- The Site's small-phone frame: S1 above.

## What is right

- Example: no part outside the view (but the 2 px above), no cut word, the page never scrolls, at four sizes in
  both languages. Each pick changes the game at once (Busy day 9 stars, Giant square 5). The mistake file marks line 7,
  in view at every size, and says what to write. Typing the fix gives "All good." A file that does not open says
  "That file did not open. Try again.", the drop-down goes back, and the second try opens.
- Mistake card: covers no control, HUD chip or pause at any size, takes no focus, close button 44x44, gone on the fix.
- Loading tip: under the bar, whole, one or two lines, at five sizes in both languages.

## Nits

- N1 Tip is white, same size as "Loading"; board 3 draws it muted on a light page.
- N2 A wrong name (`"color"`) says `Line 6: "colour" is missing from "square"` and marks line 6, not the line
  typed on; board 1 says `"color" is not something a square has. Did you mean "colour"?`.
- N3 In Japanese the mistake sentence is English between Japanese words (the spec's choice; see "For the owner").
- N4 The top bar's name stays "Change it live" in Japanese (step 8's N7 again).
- N5 The text box's focus ring shows only as a blue line on its left edge.
- N6 On the upright phone the menu's Settings row is partly cut at the bottom of the 203 px box (shell, short box).
- N7 Japanese "did not open" line wraps to leave two characters alone on the second line on the computer.

## For the owner

1. The top bar over the game column only (known note 1).
2. Mistake sentences stay English in every language (spec lines 190, 365, 742).
3. The Site frame and the file pane (S1): the row works whole only on "Play full screen".

## Last look, 2026-12-16 03:03 UTC: 01bf71d PASS

Looked at Framework `01bf71d` (draft #229, branch `claude/project-thread-antg9w`): the test game run from that commit
by the Vite plugin, as in the first look, now also listing Korean and Chinese. 112 pictures and their logs in
`/mnt/project-files/step-9-slice-end/design-round/last/`, sheets in `last-sheets/`. Every number below is measured
from all of them; by eye I looked at the phone's sheets in four languages, the 212 box in Korean and the sideways
phone in Japanese (35 pictures), not the tablet's and computer's.

- **I1 fixed.** The word at 0.5 s and 3.5 s, at five sizes: Japanese "読み込み中", Korean "불러오는 중"; on the
  phone Chinese "加载中", English "Loading". The tip is the same one at both looks (dressing again does not swap
  it), whole and inside. The bar moves 86 to 93.
- **I2 fixed.** At 360x640 the card now sits under the HUD and above the picture (card 8,83, 344x128; picture from
  y 219). It covers 0% of the picture for the first two sentences in English and Chinese, 9% for the no-comma
  sentence in Japanese and Korean, and 19% (en, zh) or 29% (ja, ko) for the long id sentence; it was 63 to 86%.
  It covers no chip, pad or pause, takes no focus and goes on the fix. Time counts 60 to 57 under it.
- **Nothing else moved.** The 212 box (49%, 65%), the sideways phone (36 to 53% in English), the tablet (0%, under the picture)
  and the computer (18%, 23%) measure as in the first look.

Not checked here: the PR preview cannot show I1, because its test game lists only English and Spanish (it read
"Loading", then "Cargando" for Spanish, `last/word-*`); the dev run above and the builder's new `loading-tip.spec.ts`
case stand for it. Korean and Chinese tips are English in my pictures because my fixture has no such words. WebKit,
Bigger text and dyslexia letters were not shot. S1 and the nits are untouched and still need their rows.

## What the last look needed (first look's note)

Once I1 and I2 are on a Framework preview or branch: the loading screen in Japanese and Korean at the five sizes
(0.5 s and 3.5 s), and the mistake card at 360x640 for the three sentences, en + ja, with the sideways phone and the
212 box shot again to see they did not move.
