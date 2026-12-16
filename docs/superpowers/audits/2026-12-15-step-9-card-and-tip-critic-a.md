- Task: step 9 Gauntlet critic A, the mistake card (criterion 9) and the loading tip (criterion 10), one round
- Last commit: judged at 21b32bf, rechecked at f596cf5, 6f02213 and 1a44235 (claude/project-thread-wxkxlr, #217)
- Next step: none; critic A's round is done (1a44235 PASS)
- Open decisions: none

# Step 9 critic A: the mistake card and the loading tip

Verdict: **21b32bf FAIL: 3 Important, 4 Nit.**

Critic: Opus 5.5, medium. Judged against the spec `docs/superpowers/specs/2026-12-09-step-9-content-files-design.md`
(criteria 9, 10, 15, "Edge cases", "Review focus") and board 2 and 3 of the mockup
https://claude.ai/artifact/Npx9wMqGZxuxMDLC9A6pWY.

## What ran

- Read S9-1b's 24 shots in `/mnt/project-files/step-9-gauntlet/shots-b/` (three sizes and the 640 by 212 page; English,
  Spanish, Spanish at the biggest text). None is in Japanese and none is the small phone sideways.
- Read `live-card/MistakeCard.svelte`, `live-card/words.ts`, `live-card/client.ts`, `loading/Loading.svelte`,
  `loading/loading.ts`, `start/start.ts` (lines 128 to 215), `theme/classes.ts` (the loading classes),
  `root/Shell.svelte` (where Bigger text's `--ts` is set) and `settings/settings.ts` (`levelStyle`).
- Graphify (index at e97413a, older than 21b32bf, so `live-card/` is not in it): `Loading.svelte` imports only
  `Progress.svelte` and `theme/classes.ts`. The rest was read from the files at 21b32bf.
- Drove the game myself at 21b32bf with a throwaway Playwright journey (not committed) on the `small-phone` profile:
  the test game on Vite's dev server (`devGame`), New game, a broken `content/level.json` saved, the card read in
  English and Japanese at 360 by 640 (upright), 640 by 360 (sideways) and 640 by 212; and the loading tip of a framed
  copy with `loadingTips`, Japanese words put in its place, at the same three sizes. Shots and numbers:
  `/mnt/project-files/step-9-gauntlet/shots-critic-a/`.
- Measured: the Japanese tip is whole at all three sizes (scrollWidth equals clientWidth: 309, 340, 340) and sits
  under the bar; the Japanese card is whole in the 212 px box (top 102.9, bottom 206 of 212) and clear of the HUD
  chips and the pause button there.

## Important

**I1. On a touch screen the card sits on the movement stick, so the game cannot be played while it shows.**
- Evidence (CSS px, `small-phone` profile, at 21b32bf): upright 360 by 640, the card is x 8 to 352, y 483.5 to 632
  and the Move stick is x 34 to 138, y 485.6 to 589.6: the stick is wholly under the card
  (`card-small-phone-upright-en.png` shows no stick at all). In Japanese the card grows to y 463.3 and also covers the
  bottom 18 px of Jump. Sideways 640 by 360, the card (x 87.5 to 552.5, y 223.8 to 352) covers the right half of the
  stick (x 37.6 to 141.6, y 218 to 322) and a corner of Jump (x 529.6 to 609.6, y 176 to 256). On the tablet
  (S9-1b's `card-tablet-es-biggest.png`) the card's corner touches the stick's ring. The card takes pointer events,
  so a thumb on those parts presses the card, not the control.
- Expected: criterion 9, "The game goes on with the last good file ... so keys and the pad still play", holds for
  touch too: the card covers no touch control, no HUD chip and no pause button (review focus), on the small phone
  upright and sideways (edge case "The smallest phone") and on the tablet, which is the owner's walk device (SE-4).
- Fix (bounded): when touch controls are shown, the card sits above the highest touch control (its `bottom` taken from
  the touch layer's top), or at the top of the box under the HUD row when there is no room; plus one case on the
  `small-phone` and `tablet` profiles that reads the card's rectangle and fails if it meets any touch control, HUD
  chip or the pause button (upright and sideways).

**I2. The card and the tip do not grow with Bigger text.**
- Evidence: the card's sizes are fixed pixels (`MistakeCard.svelte`: `font: 15px/1.35`, `h3` 17px, 13px and 14px in a
  short box), and it is mounted on the box (`client.ts` line 28), outside `.automata-shell`, which is where
  `levelStyle` sets `--ts` (`Shell.svelte` line 289 to 298). The loading screen's words are a fixed
  `600 17px/1.4` (`classes.ts` `loading`) with no `--ts`. S9-1b's shots agree: `tip-small-phone-es.png` and
  `tip-small-phone-es-biggest.png` are the same 34,804 bytes, as are the two tablet tips (15,988), so Bigger text
  changes nothing. Criteria 9 and 10 measure "Spanish at the biggest" because the biggest is meant to differ.
- Expected: as every other shell word (`calc(17px*var(--ts))` in `Shell.svelte`), the card's and the tip's words grow
  with Bigger text, and both stay whole: the card in the 212 px box and clear of the HUD (and of the touch controls,
  I1), the tip under the bar with no word cut.
- Fix (bounded): give the card the player's `--ts` (mount it inside the shell's root, or copy `--ts` onto its room)
  and size its words as `calc(15px * var(--ts, 1))` and so on; the loading screen takes `--ts` once settings are read
  (the tip is set after `createSettings`, `start.ts` line 213) and sizes its words the same way. Re-measure at the
  biggest at the three sizes and in the 212 px box; a case that reads the tip's and the card's font size at Normal and
  at the biggest and fails when they are equal.

**I3. The loading screen says "Loading" in the device's language and the tip in the player's, so one screen mixes two.**
- Evidence: `start.ts` line 160 to 161 picks the word "Loading" from the device (`navigator.language`, and only `es`
  or else `en`), while line 213 to 214 sets the tip in the player's saved language. S9-1b's
  `tip-small-phone-es.png`, `tip-tablet-es.png`, `tip-computer-es.png` and the 212 px shots all read "Loading" over
  "Las estrellas cerca de los bordes valen el viaje."; my Japanese shots read "Loading" over Japanese.
- Expected: the words on one screen are in one language, the player's (criterion 10: "from the game's own words in
  the player's language"; criterion 15: a language change is followed at once; the drunk-grandma rule).
- Fix (bounded): make the screen's word an atom like `tip`, and when the tip is set (line 213) set the word too, from
  `words.word('loading')`; before settings are read, the device's word stays as it is. A case: a Spanish player on an
  English device reads "Cargando" (the shell's Spanish word) beside the Spanish tip.

## Nit

- **N1. The English mistake sentence on a Spanish card is marked Spanish.** The card has `lang={language}` on the
  whole card, so a screen reader speaks "This is not a file the game can read yet..." with a Spanish voice. Fix: put
  `lang="en"` on the line holding `problem.message` and `problem.fix`.
- **N2. Korean words in the card and the tip are not kept whole.** The shell's root keeps Korean words whole
  (`[&:not(:lang(ja),:lang(zh))]:[word-break:keep-all]`, `Shell.svelte` line 289); the card and the loading screen
  are outside it and do not. Fix: the same rule on the card's room and on `.automata-loading`.
- **N3. No shot in Japanese or sideways.** Criteria 9 and 10 ask for Japanese, and the edge case asks for the small
  phone sideways; S9-1b's set has neither. Mine (above) cover them for this round; the screens page (SE-3) should
  carry them after the fixes.
- **N4. The test game's page file is still owed.** Spec: the test game's `public/config/page.json` with
  `loadingTips` (S9-1a's file). At 21b32bf it does not exist and `automata.json` lists no page; `loading-tip.spec.ts`
  adds one through `framed`. Tell the lead, whose file it is.

## Rulings on S9-1b's open notes

1. **Core's sentences stay English in a Spanish game: accepted, not a finding.** The spec decides it ("Calls made in
   writing": mistakes are in English, read by the person making a game; "Boundaries": mistakes in other languages
   are out). Only N1 (how it is marked) is asked.
2. **The card partly covers the touch S button on the small phone: Important (I1),** and it is worse than noted: the
   card covers the whole Move stick upright and half of it sideways.
3. **The card and tip don't grow with Bigger text: Important (I2).**
4. **Tip words owed in pt/ja/zh/ko: not owed.** Criterion 15's six languages are for shell words; the card's four words
   are in all six (`live-card/words.ts`). The tips are the test game's own words, and the test game's languages are
   `["en", "es"]` (`automata.json` line 6); `automata check` asks a game for its tips in its own languages only
   (criterion 10). Nothing to add.

## Recheck of the fixes at f596cf5

Verdict: **f596cf5 FAIL: 1 Important (R1).** I1 and I3 pass; I2's fix makes the card cover the HUD in the 212 px box.

What ran: read the fix diff 21b32bf..f596cf5 (`MistakeCard.svelte`, `Loading.svelte`, `loading.ts`, `start.ts`,
`classes.ts` and the two journeys). Drove it again with a throwaway journey (not committed) on the `small-phone` profile
with `?touch`, Bigger text set through the kept settings (`textSize` 0 and 2), on Vite's dev server: the card in
English, Japanese and Spanish at 360 by 640, 640 by 360, 640 by 212 and 810 by 1080, each read for being inside the
box and meeting no touch pad, HUD chip or pause button; and the tip of a Spanish player at the biggest on an English
device at the same four sizes. Shots and numbers: `/mnt/project-files/step-9-gauntlet/shots-critic-a-recheck/`.

- **I1, passes.** At Normal and at the biggest, in every language and at every size above but the one in R1, the card
  meets no touch pad, HUD chip or pause button and is whole in the box (upright: card y 245 to 394, above Jump; sideways:
  x 150 to 522, between the stick and Jump; tablet: x 254 to 608, beside the stick).
- **I2, the size passes:** the card's heading goes 17 px to 22.1 px (14 px to 18.2 px in a short box), the tip 17 px to
  22.1 px, and the tip stays whole under the bar at all four sizes (212 px box: tip y 127.5 to 158.5, bar bottom 114.3).
- **I3, passes:** a Spanish player on an English device reads "Cargando" over the Spanish tip.
- N1 and N2 are fixed too (`lang="en"` on the sentence; `keep-all` on the card and the loading screen).

**R1 (Important). At the biggest text, in the 212 px box, the card covers the HUD chips.**
- Evidence (CSS px, 640 by 212, touch, f596cf5): Spanish at the biggest, the card is y 33.4 to 206, x 156 to 521.6,
  and it meets both chips ("Estrellas" and "Tiempo"; shot `card-box212-es-ts2.png` shows "Tiempo" hidden under it).
  English at the biggest: card from y 55.4, meets the "Tiempo" chip; Japanese: from y 33.4, meets it too. At Normal it
  is clear (from y 102.9). Not measured without touch controls (the card is then wider and centred), but the same
  growth applies.
- Expected: criterion 9 names this very case: "in Spanish at the biggest: the card is whole inside the game's box; it
  does not cover the HUD's chip or the pause button".
- Fix (bounded): in a short box (the `@container (max-height: 300px)` rule) let Bigger text grow the card's words
  less, or not at all, so the card's top stays below the HUD row; and add 640 by 212 (with and without touch) to the
  sizes of the new `live-content.spec.ts` case, which today checks 360 by 740, 740 by 360 and 820 by 1180 only, so it
  could not catch this.

## Second recheck, R1 at 6f02213 (fix 41d01b0)

Verdict: **6f02213 FAIL: 1 Important (R2).** R1 passes; R2 is new, made by the I1 fix (f596cf5), seen on this run.

What ran: read 41d01b0's card change (the short box's sizes back to 13 px and 14 px, no `--ts`). Drove the card at
640 by 212 with and without touch (a fresh browser context with `hasTouch` off), Normal and biggest text, Spanish,
English and Japanese; then once at 1280 by 720 with no touch. Shots: `/mnt/project-files/step-9-gauntlet/
shots-critic-a-recheck-2/`.

- **R1, passes.** At 640 by 212, all twelve runs (touch on and off, Normal and biggest, es, en, ja): card y 102.9 to
  206, whole in the box, meets no touch pad, HUD chip or pause button, cross 44 by 44, no line wider than its box.
  The short box no longer grows with Bigger text; the rest of the card and the tip still do (first recheck).

**R2 (Important). With no touch controls, the card stretches across the whole box, unlike board 2.**
- Evidence: 1280 by 720, no touch, at 6f02213: the card is x 8 to 1272 (1264 px wide), a bar along the bottom
  (`card-1280-touchfalse-ts0-en.png`); at 640 by 212 with no touch it is x 8 to 632. At 21b32bf it was a 465 px card in
  the middle (S9-1b's `card-computer-es.png`), as board 2 of the owner's approved mockup draws it. Cause:
  `MistakeCard.svelte`'s `between` is `pads.every(...) && to - from >= 300`; with no pads `every` is true and
  `from`/`to` are the box's edges, so the "room between the controls" width is used whenever there are no controls.
- Expected: on a computer (the main place a game is made) the card looks as board 2 draws it: centred, at most
  31em wide; the gap placement only when there are controls on both sides.
- Fix (bounded): `between` also needs `pads.length > 0` (or a pad on each side); and one case at 1280 by 720 with no
  touch that reads the card's width is at most 31em (465 px at 15 px) and its middle is the box's middle.

## Third recheck, R2 at 1a44235

Verdict: **1a44235 PASS.** Nothing Important is left from this critic; the Nits N3 and N4 stand as notes.

What ran: read the change in `MistakeCard.svelte` (`between` now needs `pads.length > 0`). Drove the card in Spanish
at the biggest text, on Vite's dev server, in fresh browser contexts. Shots: `/mnt/project-files/step-9-gauntlet/
shots-critic-a-recheck-3/`.

- 1280 by 720, no touch: card x 337.8 to 942.3, 604.5 px wide (31em at 19.5 px), its middle on the box's middle,
  meets no HUD chip or pause button. As board 2.
- 640 by 212, no touch: card x 118.5 to 521.5 (403 px, centred), y 102.9 to 206, meets nothing (R1 still holds).
- 640 by 212 and 640 by 360 with touch: the card still sits between the controls (x 156 to 521.6 and x 149.6 to
  521.6) and meets no pad, chip or pause button (I1 still holds).
