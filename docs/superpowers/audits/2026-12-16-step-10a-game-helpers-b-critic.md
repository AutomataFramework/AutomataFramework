f0387d2 FAIL: 1 important

# Step 10a, part b (the shell's hints and HUD pieces), Gauntlet critic B, rounds 1 and 2

- Task: judge part S10a-1b (criteria 9 to 13 and 22) at f12eff5, then recheck builder B's fixes (51bc92d) at the
  branch head f0387d2 (claude/project-thread-bni398, draft #242).
- Last commit: f0387d2 (judged); this file only, on claude/project-thread-7m0clj.
- Next step: none for critic B: this was the last round. R2-I1 is left for a queue row or a fix the lead chooses.
- Open decisions: the lead's, on R2-I1 (fix in this slice, or a queue row).

## Round 2, at f0387d2 (the fixes only; the last round)

Read: `git show 51bc92d` (part b's one fix commit; 4105dff, 09c088c and the merge f0387d2 are part c's and the
merge, not judged here).

| Check | Result |
| --- | --- |
| `bun test --isolate` on the same shell unit tests and architecture test as round 1 | 110 pass, 0 fail (two new: `holdPlace`, `readsGame`) |
| `action-hints.spec.ts` and `hud-count.spec.ts`, `--project=small-phone --project=computer` | 90 pass, 18 skipped as written, 0 fail (four new cases: the two-things reader, leaving mid-hold, on both profiles) |
| Builder B's re-shot `b7/` pictures | "..." is three dots with the letters on; the lit dot sits over the sign's ring; the empty hold ring shows its track on the dim "Hold Open" |
| Critic's probe on `computer` (keys), `?things=3&near=3`, English text 0 and Spanish Bigger text 2 with the letters | English: the two Hold chips sit 13 px apart. **Spanish: the two Hold chips overlap by 114 px and the first reads "Tab Ma"** (R2-I1) |
| CI on #242 at f0387d2 (run 49863317739) | see "CI, round 2" below |

- **I1: fixed.** "..." is an SVG of three circles, `aria-label` still "More", `letter-spacing` gone. The measure now
  counts three dark marks across the "..." button's middle with the letters on and off; the old slab gives one, so
  the check fails by itself on the old code.
- **I2: fixed.** One live region (line 153 deleted; the new journey asserts one region holds the words). `named()`
  keeps which thing was last named; `spoken()` says the thing and its actions when the light comes to a new thing and
  the lit word alone while it moves inside it, whatever else is in reach. The rewritten `things.test.ts` case is not
  weaker: it keeps the old two cases (whole thing first, one word after) and adds the two-things moves, a still frame
  that says nothing new, a return to the first action ("open", not the whole thing again) and the move to the sign.
  The new journey hears "Chest: Look, Open, Lock", then "Open", "Lock", then "Sign: Read, Turn it".
- **I3: fixed for one hollow ring, not for two (R2-I1).** `holdPlace` is pure, keeps the chip whole inside the
  picture, and goes below the ring when above meets a HUD chip or the top; its unit test has round 1's case (chip
  12..140 by 12..60, thing at 30, 40) and both sides. `.hop` is in the measure. The bar now keeps clear of Hold
  chips too.
- **M1, M2, M4, M5: fixed.** Lit marker `z-index: 1`; ring track `var(--muted)`; `readsGame` (unit test) for a
  count's `of` path; a leave-mid-hold journey (hidden, key let go away, shown, resume: ring 88, chest shut).
- **M3: left for the design round**, as the lead chose.

**R2-I1. With three things in reach by keys or a pad, the two Hold chips are placed without looking at each other,
and at Bigger text one covers the other's word (criteria 10 and 10b).** `holdPlace` is given the HUD chips only, so
each hollow ring's chip goes above its own ring regardless of the chip already placed beside it. Evidence: the
critic's probe, `?things=3&near=3`, Spanish, Bigger text 2, dyslexia letters, 1280 by 720: Hold chips at x 231..457
and 343..569, both y 259..293; the shot shows "Tab Ma" under "Tab Mantener". At English Normal text they clear by
13 px, which is why nothing caught it: the measure journey runs `near=2` only (one hollow ring). Expected: every Hold
chip whole and readable, none meeting another (criterion 10's "none overlaps ... another button", 10b's three
things). Bounded fix: in `ActionHints.svelte`'s `frame()`, place the hollow rings' chips in turn and pass the ones
already placed (and the markers) into `holdPlace`'s `others`, so the second goes below when above meets the first;
add a unit test with two rings 56 px apart and 226 px chips, and one `near=3` case (Spanish, Bigger text 2, letters
on) to the computer's measure.

## CI, round 2

Run 49863317739 at f0387d2 (watched to the end): every job passes, all ten browser pieces and browser-all included.
WebKit, read from the piece logs: 31 `tablet` cases of `action-hints.spec.ts` pass in piece 4 (the new two-things
reader and leave-mid-hold cases among them), the five `hud-count.spec.ts` cases pass on `tablet` in piece 10, and
`helpers-agree.spec.ts` passes on `phone-webkit` in piece 5. No case failed anywhere.

## Round 1, at f12eff5: "f12eff5 FAIL: 3 important"

Critic: Opus 5.5, medium, read-only. Read: CLAUDE.md, the briefs (`/mnt/project-files/step-10a-build/briefs.md`),
the spec (`docs/superpowers/specs/2026-12-16-step-10a-game-helpers-design.md`: "The helpers", criteria 9 to 13 and
22, "Edge cases"), the approved mockup (https://claude.ai/artifact/7ytoGS2FdjPYxkGLvirs3T, shot from
`/mnt/project-files/step-10a-mockup/index.html`), builder B's 48 pictures in `/mnt/project-files/step-10a-build/b7/`,
and the diff 368d61b..f12eff5 of `packages/shell` (action-hints, hint-list, hint-look, hint-place, hud, hud-count,
words/numbers.ts, formats, navigate, places.ts) with the test game's `things.ts`. Graphify's index is at de83a0f,
before the slice and before 10c, so every new or moved file was read directly.

## What ran, at f12eff5

| Check | Result |
| --- | --- |
| `bun test --isolate` on the shell's hint-list, hint-place, hint-look, hud, words and formats tests, and the shell architecture test | 108 pass, 0 fail |
| `bun test --isolate packages/tools/tests/features/check/hud-count.test.ts` | 3 pass (a wrong `icon` and `of` named in plain words with file and line) |
| `action-hints.spec.ts` and `hud-count.spec.ts`, `--project=small-phone --project=computer` (Chromium) | 86 pass, 18 skipped (as written: sideways only on the small phone, hold-Next on the computer), 0 fail |
| Critic's probe: two things (`?things=3&near=2`), Tab twice, every `[aria-live]` region read after each | lit goes Look, Open, Lock; **both** hint regions say "Chest: Look, Open, Lock" each time, never the lit one (I2) |
| Critic's probe: the 212 px box (640 by 360), Spanish, Bigger text 2, seven actions, letters off and on; "..." shot alone | letters off: three dots; **letters on: one grey slab** (I1); the lit marker (22 px) and the sign's ring (44 px) overlap (M1) |
| Critic's `/tmp/critic/hop.test.ts`: `markerPlace` with a HUD chip over the thing, then Marker.svelte's "Hold" chip sum | **fails**: the marker moves to y 75, the Hold chip spans y 28 to 56 over a chip ending at 60, and starts 20 px left of the picture (I3) |
| Critic's probe: hold Open half way (ring at 55.7 of 88), page hidden then shown | the game pauses; shown again the ring is empty (88) and the chest is shut: the edge case holds, but no journey checks it (M5) |
| CI on #242 at f12eff5 (run 49858511266) | see "CI" below |

## Important

**I1. On touch with the dyslexia-friendly letters, "..." is drawn as a grey slab, not three dots (criteria 10 and
10a).** `.more` is the text "•••" with `letter-spacing: 2px` in the shell's font; with the letters on, that font is
OpenDyslexic, and the three bullets come out as one solid bar. Evidence: builder B's own
`b7/small-phone-sideways-7-es-text2-letters.png` (the second pill by "Mirar" is a filled grey rectangle) against
`b7/small-phone-sideways-7-es-text2.png` (three dots); the critic's element shots of `.more` show the same (computed
font `OpenDyslexic, "Noto Sans", ...`). The measure passed because `scrollWidth` cannot see a glyph that draws wrong.
A person who needs those letters meets a blank button where "more" should be (drunk-grandma test). Expected: three
dots, the same with any letters, as the mockup draws. Bounded fix: draw the dots in the page as an SVG of three
circles (no glyph, no font file), keep `aria-label={$t('more')}`; add one pixel check to the measure journey, letters
on, that the "..." button holds three separate dark blobs (or compare its shot with the letters-off one).

**I2. A screen reader does not hear the lit action change when two or more things are in reach, and the words sit in
two live regions (criteria 10 and 10b).** `spoken()` returns the lit thing's name and all its actions whenever
`reach.things.length > 1`, so moving the lit action inside one thing leaves the text the same and nothing is said.
Evidence: the critic's probe at `?things=3&near=2`: Tab lights Look, then Open, then Lock (the bar shows it), and both
regions keep "Chest: Look, Open, Lock". The journey that checks "the lit one when it changes" runs with one thing only.
Also `ActionHints.svelte` line 153 is a second `aria-live="polite"` region with the same words as `p.hint-words`
(line 93), mounted with the bar: where a reader announces a region that arrives with words in it, the thing is said
twice, not once (criterion 10's "once"); it is the same text twice either way (DRY). Expected: the thing's name and
actions once when a thing shows or the lit thing changes; the lit action alone when it changes inside the same thing,
whatever is in reach; one region. Bounded fix: in `spoken()` decide by whether the lit *thing* changed (keep the last
lit thing's place in the bar and compare), not by how many things there are; delete line 153; add the two-things
case to the screen-reader journey (Tab inside the chest is heard as "Open", Tab onto the sign is heard as "Sign: ...").

**I3. With keys or a pad, a hollow ring's "Hold" chip is placed outside every check: it can sit on a HUD chip and run
off the picture (criteria 10 and 10b).** `markerPlace` keeps a marker inside the picture and moves it below any HUD
chip, but `Marker.svelte` puts the "Hold" chip 36 px above the marker, centred on it, with no clamp: after the move it
lands back on the chip it was moved away from, and a thing near an edge cuts it. Evidence: `/tmp/critic/hop.test.ts`
(chip 12..140 by 12..60, thing at 30, 40, keys): marker at 30, 75; Hold chip at y 28..56 on the chip, x -20..80.
"Tab Mantener" is about 225 px wide at Bigger text 2 (`b7/computer-own-7-es-text2-letters.png`), so a thing within
about 112 px of a side cuts the word. The measure journey does not look at `.hop` at all (it measures
`.bar button`, `.hud .chip`, `.touch .pad` and `.marker`). Expected: every Hold chip whole inside the safe box and
clear of HUD chips, the pause button, the bar and other markers, measured like the bar. Bounded fix: one pure
`holdPlace(marker, width, height, picture, others)` in `place.ts` beside `markerPlace` (above the marker; below it
when above meets a chip or the top; x clamped with `clamp` to keep it whole), unit tests for the chip and both sides,
and `.action-hints .hop` added to the measure journey's checked boxes.

## Minor

- M1. On touch the lit marker (22 px) is drawn under the next thing's 44 px ring when two things are close: in the
  212 px box the lit dot spans x 189..211 and the sign's ring 206..250 (probe), and the ring is drawn on top
  (`b7/small-phone-*-text*.png`, the filled dot half hidden). The mockup draws both whole. Draw the lit marker last
  (or above, with a z-index), so the dot that says which thing the buttons are for is never covered.
- M2. On a dim (not lit) button the hold ring's empty track is invisible: Ring.svelte draws it in `var(--line)` and
  `.act:not(.lit)` fills the button with `var(--line)`, so "Hold Open" has a 34 px blank before it
  (`b7/computer-own-7-en-text0.png`). Draw the track in `var(--muted)` (or the words colour at low opacity), measured
  at 3 to 1 against the button.
- M3. Filled count pictures take the words colour; the mockup's hearts are red. Shape carries the meaning (criterion
  12 holds); a colour is the owner's or the game's choice. For the design round, not a fix here.
- M4. Call (4): a count whose `of` is a `game.*` path while `shows` is not is not refreshed by the store listener
  (navigate.ts line 385 tests `shows` only), but `drawn()` refreshes every drawn frame (line 396), so in play it is at
  most one frame late. Optional one-line fix: also test `typeof item.of === 'string' && item.of.startsWith('game.')`.
- M5. Edge case "the person leaves mid-request" has no journey. The critic's run shows it holds (pause on hide, ring
  empty, chest shut); add it to `action-hints.spec.ts` so it stays true.

## Builder B's calls

1. **About 685 lines in four parts against the spec's 170.** Agreed, with one trim. The parts are what the spec asks
   for: a pure place (`place.ts`, 140), a pure tap (`tap.ts`, 60), a measure of drawn boxes, the marker, ring and
   face, and the bar's own markup and styles (a third of `ActionHints.svelte` is CSS). Nothing builds ahead of a
   user (YAGNI) and each part has one job (SOLID). The trim: the second live region (I2). I3's `holdPlace` adds
   about 15 lines to `hint-place`, inside its budget (175 of 200).
2. **The bar keeps clear of markers by showing fewer buttons and "...".** Agreed: it keeps "nothing but the marker is
   drawn over the thing", and every action stays reachable through the group and Next.
3. **The screen-reader words in an always-mounted hidden region.** Agreed for the first words: the probe finds
   `p.hint-words` in the page and empty before the first hint, and filled when the chest is reached. Not met for the
   lit action with two things, and the second region doubles it (I2).
4. **The count's value as text "2/3"; the `of` path edge.** Agreed on the text (one value per chip, the store
   unchanged); the edge is at most one frame late in play (M4).
5. **Time words round down.** Agreed for played time and a clock counting up. A countdown shows 0:00 during its last
   second; the spec is silent, and builder C's leftover row (one rounding for viewer and plan) is the place to settle
   it, not this round.
6. **The count left out of the measure on the upright small phone at Bigger text 2.** Agreed: the HUD's fixed slots
   meet each other there before this slice (the 10c wrap-up holds the queue row).
7. **Tab as `next`: no focus walk in play, Tab still walks focus on pause; the error screen not stepped.** Agreed:
   `session.reader?.inPlay(playing)` sits after `show()`'s branches, so the error screen gets `playing` false by the
   same line; the journey covers play and pause. The error screen is "assumed to pass, not tested".

## CI

Run 49858511266 at f12eff5: rules, commit-authors, private-names, plan, build, lint, typecheck, test, budgets and
preview pass. Browser pieces 1, 4, 5, 8 and 10 pass; pieces 2, 3, 6, 7, 9 and browser-all were cancelled when a
newer push started a run (not failures; read again on the next head). The WebKit runs this part needs were in the
pieces that finished: on `tablet`, every `action-hints.spec.ts` case that runs there (criteria 9, 10a, 10b, 11, the
screen reader in both languages, Less motion, and all 16 upright measures) and all five `hud-count.spec.ts` cases
pass; on `phone-webkit`, `helpers-agree.spec.ts` passes, so critic A's I2 is closed. Skipped on `tablet` as written:
hold Next (the computer's), the touch replay (the small phone's) and the sideways measures (the small phone's).

## Passes

Criterion 9 passes (marker and button within a frame, `use` does it, walking away clears both, nothing drawn in a
replay, touch round in the 212 px box replays to the computer's hash). Criterion 10a passes (every one of seven
actions by keys, pad and touch; groups and "..."; 20 no bigger than 7 in the unit test; `touch: false` read and
skipped). Criterion 11 passes (ring fills by share, Less motion moves nothing else, letting go early empties it).
Criteria 12 and 13 pass (pictures and outlines, past five one picture and the number, "2 of 3" read aloud, the check's
plain words, `1:05` and `1:02:03`, 12,500 and 12.500 changing at once, one formatter per language and kind).
Criterion 22 passes (features.md rows; `tests/feature-map.test.ts` passes in the unit run's 108). Criterion 10 fails on
I1 and I3 and the screen-reader half of 10 and 10b on I2. Line budgets: the bar's four parts and the HUD's two hold.
