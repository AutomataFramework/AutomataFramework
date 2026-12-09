# Step 5 Saves: design round (slice end SE-2)

- Current task: SE-2 design round of step 5 Saves, a fresh reviewer (Fable 5.2, medium); findings only, no fixes.
- Last commit: 86f838c (the branch's base; this file is the branch's only change). Written 2026-12-09 01:31 UTC.
- Next step: the builders fix F1 and F2; this reviewer then takes the last look at what the fixes touched.
- Open decisions: none for the owner. For the coordinator: who fixes (both Important findings are in
  `packages/shell/`), and whether the Nits ride with the fix or wait for their files' next touch.

**86f838c FAIL: 2 important** (6 nits, 5 pre-existing, noted)

## What was judged

| Repo | Commit | Where it was looked at |
| --- | --- | --- |
| Framework | 86f838c | the shell test game, https://automata-framework-preview.ruken-beta.workers.dev |
| Examples | 05487d3 | https://automata-examples-preview.ruken-beta.workers.dev/save-and-come-back/ |
| Site | 837c0fd | https://automata-site-preview.ruken-beta.workers.dev (home and `/examples/save-and-come-back/`) |

Judged against the spec `docs/superpowers/specs/2026-12-08-step-5-saves-design.md` (criteria 5 to 9, 13, 13a, 13b,
14, 15), its mockup, `REVIEW.md`, `visual-check` and the "Approved screens" line for #162 at 0f09b76. The previews
carry no commit mark a page can read; each repo's `main` was at the commit above when the pictures were taken
(01:10 to 01:30 UTC), and the Site and Examples pages showed that commit's work (the new row, the new example).

## Pictures

237 pictures, every one opened and checked one by one, in `/mnt/project-files/step-5-slice-end/design-round/`.
Sizes: small phone 360 by 640 (`phone`), the same held sideways 640 by 360 (`phone-sideways`), tablet 810 by 1080,
computer 1280 by 720. All in Chromium, the only browser in this container; the tablet pictures are Chromium at the
tablet's size with touch, not WebKit (see Edge cases).

- Test game, 124: `phone-01..37`, `phone-sideways-01..37`, `tablet-01..22`, `computer-01..28`. Menu with and
  without Continue, play twice, the saving sign in play and over pause, pause, "Save your game" (empty, kept,
  save over), "Your saves" (Autosave first, scrolled, after a delete), the load, save-over, delete and leave
  questions, the can't-keep-saves notice; on both phone sizes also Spanish, Bigger text and dyslexia letters.
- Saves example, 87: `example-phone-01..22`, `example-phone-sideways-01..22`, `example-tablet-01..21`,
  `example-computer-01..22`. Cover, menu, play twice, the sign at a star and gone, pause, both saves screens, the
  four questions, the delete, menu with Continue, reload, Continue, play again, the notice with storage refused.
- Site, 26: `site-<size>-01..06` (home list, the row in view, the example's page top, frame, words and buttons,
  whole page), `site-share-picture-save-and-come-back.png`, `site-phone-07-example-at-frame-size-312x324-…`.

Play was looked at twice everywhere, about 0.5 s and 3.5 s in, numbers read at both. Test game: Time 6 then 3, the
player moved. Example (nothing moves by itself, so the square was sent walking): the square went from x about 150
to the right edge with Stars 0 at both looks, then Stars 1 with the sign at the star, sign gone 0.6 s later, Stars
2 after the reload and Continue. Nothing that should move stood still.

## Findings

### F1

- UNIT: `packages/shell/` save card on "Your saves" (`SaveCard.svelte`), and `save-cards.spec.ts` criterion 7.
- TAG: Important.
- REQUIREMENT: criterion 7 (no word cut at each size, text size and language, dyslexia letters included); the
  drunk-grandma rule.
- REASON: on the upright small phone at Bigger text the bin takes the width the words need, and names and details
  break inside a word.
- EVIDENCE: 360 by 640, test game. `phone-35`: "Autosav / e". `phone-33` (dyslexia letters): "Autos / ave" and
  "Stars / 6 · 14 / min / played". `phone-34` (Spanish): "Guardad / o / automáti / co". `phone-26`, `phone-27`
  (Spanish, dyslexia letters): "Guard / ado / auto / mátic / o", "Estrell / as", "Parti / da 2", one card about
  650 px tall, so one card fills the screen. Normal text is right, and so is "Save your game", which has no bin.
  The criterion-7 journey passes because it measures overflow, not a word split over two lines.
- EXPECTED: at every text size and language on the 360 px phone a name is never broken inside a word, and a card
  stays short enough that the next card shows.
- FIX: first make the criterion-7 measure fail on a word split across lines (each word's letters share one line
  box), then, when the words' column is too narrow, stack the card (picture above the words, or the bin under
  them) so words wrap only at spaces. Files: `SaveCard.svelte`, its styles, `save-cards.spec.ts`. No copy change.

### F2

- UNIT: `packages/shell/` question box (`Dialog.svelte`), as the load, save-over, delete and leave questions.
- TAG: Important.
- REQUIREMENT: criteria 13, 13a, 13b (each question offers both answers) and 14 (the example does all of it); the
  drunk-grandma rule (nothing that needs explaining); `visual-check` step 1 (the action in view).
- REASON: when the box is short, the second answer is out of sight and nothing hints it is there: no fade, no
  cut edge. A player sees one button, "Keep it" or "Keep playing", and cannot find how to save over, load, delete
  or leave.
- EVIDENCE: (a) default settings, the Saves example on the sideways small phone (its game box is 212 px tall
  between the top bar and the controls strip): the box is [108, 64, 425, 188], its answers scroll 148 px inside
  79 px, and "Save over it", "Load", "Delete", "Leave" sit at y 240 to 300, wholly hidden:
  `example-phone-sideways-10`, `-14`, `-15`, `-17`. (b) the test game on the sideways small phone with Bigger text
  and dyslexia letters: "Guardar encima" off the screen (`phone-sideways-32`), "Salir" (`-33`), "Borrar" half cut
  (`-28`), English "Leave" at y 319 to 396 of 360 (`-37`). The lists on the same screens do fade at the bottom;
  the question does not. This is not row 4-m: that row is the menus' buttons, and these questions are new in
  step 5.
- EXPECTED: at 640 by 360, in the test game and inside the example's 212 px game box, both answers of every
  question can be seen without scrolling; if they ever cannot, the cut is plain (the list's fade).
- FIX: in a short box put the two answers side by side (or shrink the heading and gaps) so both fit; keep the
  list's bottom fade as the fallback. A journey at 640 by 360 with a 212 px tall game box checks both answers are
  in view for the four questions. Files: `Dialog.svelte`, its styles, one journey in `saves.spec.ts` or
  `save-cards.spec.ts`.

### F3

- UNIT: `packages/shell/` question heading with dyslexia letters.
- TAG: Nit.
- REQUIREMENT: criterion 7 (no overlap).
- REASON: at Bigger text with dyslexia letters a two-line heading's lines touch.
- EVIDENCE: `phone-28` "¿Borrar / Partida 2?", `phone-31`, `phone-32`, `phone-sideways-37` "Leave the / game?".
- EXPECTED: the two lines stand clear of each other.
- FIX: a line height for the heading that fits the dyslexia letters. Files: the dialog's styles.

### F4

- UNIT: `packages/shell/` the saving sign's place in play.
- TAG: Nit.
- REQUIREMENT: the spec's sketch ("a 36 px ring in the bottom right corner of the game's box", lines 149 and 626).
- REASON: in play the ring sits in the bottom right of the page area, not of the game's box, so on sizes with
  bars it is on the black beside or under the game. #162 names "top right over a screen, bottom right in play" and
  the owner approved its pictures, so this is a note on "the game's box", not a blocker. Spec line 626 ("the same
  everywhere") is stale.
- EVIDENCE: `phone-04` (ring at [308, 588, 36, 36], under the game band, on black), `tablet-04` (about 550 px
  under the game), `phone-sideways-04` (ring [588, 308, 36, 36] beside Jump [510, 248, 80, 80]: the boxes share
  2 px, the round shapes do not touch), `example-phone-05`, `example-phone-sideways-05`, `example-tablet-05`,
  `example-computer-05` (on the black bar right of the game).
- EXPECTED: the ring inside the game's box, or the spec's lines say "the page's bottom right".
- FIX: one of the two, the builder's call. Files: the sign's styles, or the spec's two lines.

### F5

- UNIT: `packages/shell/` the can't-keep-saves notice.
- TAG: Nit.
- REQUIREMENT: the mockup's board "Pause, the save could not be kept" (a bar with a close mark).
- REASON: built as plain words under the title, with no way to close it. Clear to read; inside the owner's
  approval at 0f09b76. Noted because it adds three lines to the pause screen (see E2).
- EVIDENCE: `phone-22`, `tablet-21`, `example-tablet-21`, `example-computer-22` (Main menu falls into the fade
  on a 1280 by 720 computer inside the example).
- EXPECTED: as approved; shorter words would keep every pause button in view.
- FIX: none asked. If touched: a shorter line. Files: the message files.

### F6

- UNIT: `packages/shell/` "Your saves" after a delete, and a scrolled list's top edge.
- TAG: Nit.
- REQUIREMENT: polish (`visual-check` step 1).
- REASON: after a delete the list stays scrolled a little, so the first card butts the title; a scrolled list is
  cut hard at the top while the bottom fades.
- EVIDENCE: `phone-sideways-15`, `example-phone-sideways-16`, `example-computer-12` ("Autosave" cut at the top).
- EXPECTED: after a delete the list shows the focused card whole; a scrolled list fades at the top too.
- FIX: scroll the focused card into view after the delete; a top fade when scrolled. Files: `List.svelte` styles.

### E1

- UNIT: Examples `harness/` top bar.
- TAG: Nit.
- REQUIREMENT: no word cut (the bar's own name).
- REASON: on the upright small phone the bar cuts the example's name.
- EVIDENCE: `example-phone-01` and every upright phone picture: "Save and come ba…"; `site-phone-03`: "Save and
  co…" inside the Site's frame. Whole on the other sizes.
- EXPECTED: the name whole, or wrapped.
- FIX: smaller name or icons without their words at that width. Files: the harness top bar's styles.

### E2

- UNIT: `packages/shell/` pause screen with the notice, in a short game box.
- TAG: Nit (fold into row 4-m).
- REQUIREMENT: one main action in view.
- REASON: with storage refused, on the sideways small phone inside the example the pause screen shows the title
  and the notice and no button, only a sliver of Resume.
- EVIDENCE: `example-phone-sideways-22`.
- EXPECTED: Resume in view.
- FIX: with 4-m (step 6). Files: as 4-m.

### Pre-existing (seen again, not new)

- P1, row 4-m: sideways small phone, menus and lists below the fold; worse inside the example's 212 px box. The
  menu's only button is half faded (`example-phone-sideways-02`, `-18`, `-19`), pause shows Resume only (`-07`),
  the test game's pause shows three of five (`phone-sideways-07`).
- P2, the row owed from the Examples #73 review: "Your saves" and "Save your game" show under one card on the
  sideways small phone inside the example (`example-phone-sideways-08`, `-09`, `-11`, `-13`, `-20`).
- P3: the dyslexia font draws "ó" with the accent after the letter ("versio´n", `phone-27`, `phone-36`). The
  message file holds the right letter. Suggested queue row: the font lacks the joined letter or falls back.
- P4, Site held row "Small phone: the examples frame": the Site's frame on the small phone is 312 by 324, and
  the example at that size opens on "Turn your screen sideways" with its only button below the box's edge
  (`site-phone-07-…`, the example loaded alone at 312 by 324). Every example, not only this one.
- P5, PG-f P1: the pause button is named "Paused" while the game plays.

### Right, by size (no finding)

- Test game: tablet 12 to 22 and computer 01 to 28 all right: both answers of every question in view, focus
  rings plain on Continue, a card, a bin and "Keep it"; bins 48 px wide; Autosave first; the notice readable.
- Example: upright phone, tablet and computer all right through the whole flow; pictures on the cards show the
  square and the star; "Stars N · Under 1 min played"; after the reload Continue opens "Your saves" and the
  Autosave gives back Stars 2.
- Site: the row "Save and come back" under "Menus and screens" at all four sizes, 44 px tall, marked as the
  page when chosen; its page's title, line, address and two 52 px buttons uncut; no sideways scroll (page width
  equals the window at each size); the share picture is 1200 by 630 of play, served with status 200, and the
  page names it. In `site-computer-06` the controls strip is caught mid-slide: the whole-page capture resizes
  the frame; not a defect.
- Script leftovers, not findings: the no-graphics-card note shows in this container; hover makes one card a few
  px wider in the computer pictures.

## Edge cases

- Leaving mid-request: a reload straight after a star and after a save by hand kept both (`example-*-19..21`).
  Hiding the page in play was not driven here; the SE-1 walk and the journey "edge case: hidden … 40 times" cover
  it.
- Slow or failed network: saves are kept on the device, so nothing waits on the network. The failing case that
  exists, a device that refuses to keep saves, was driven (`*-cannot-keep-saves-notice`): the notice shows and
  play goes on.
- Smallest phone: 360 by 640 both ways, with Spanish, Bigger text and dyslexia letters. F1 and F2 are there.
- WebKit: not installed in this container. The tablet pictures are Chromium at the tablet's size. The real
  tablet profile (WebKit) runs in CI's `browser N of 10` jobs and `browser-all` on each repo's `main`; their
  result was not re-read for this round.

## Verdict

86f838c FAIL: 2 important (F1, F2), both in `packages/shell/`. Examples 05487d3 and Site 837c0fd have no
Important finding of their own; F2 shows most plainly inside the example. The same reviewer takes the last look
on what the fixes touch.
