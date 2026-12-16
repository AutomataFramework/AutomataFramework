468437a FAIL

- Task: step 10 Gauntlet critic, the damaged-save card and its question (criteria 5 to 7), round 1 of at most 2
- Last commit: judged at 468437a (claude/project-thread-lqmz5d, draft #234)
- Next step: the builder fixes I1; this critic judges the fix (round 2)
- Open decisions: none

# Step 10 critic: the damaged-save card and question in a real example's 212 px box

Verdict: **468437a FAIL: 1 Important, 3 Nit.**

Critic: Opus 5.5, medium. Judged against `docs/superpowers/specs/2026-12-16-step-10-episodes-and-editions-design.md`
(criteria 5, 6, 7, "The Gauntlet", "Review focus") and board 2 of the mockup
https://claude.ai/artifact/SRraQVtwDXDZWBHakpi9q6. Measured 2026-12-16 about 04:15Z.

## What ran

- A real example built against the branch: Examples `main`'s `examples/core/save-and-come-back`, with the four
  `@automataframework/*` packages linked to this branch's own build (`pnpm build` at 468437a), Spanish added to its
  `automata.json` (with its four words in Spanish) and OpenDyslexic imported as `settings-for-everyone` does, so the
  letters switch really changes the letters (without the font the shell drops the setting: the first run read
  `readableFont: true` with Noto Sans on screen). Nothing of this was committed. Build script and drive:
  `/mnt/project-files/step-10-gauntlet/critic-damaged-card/` (`build-one.ts`, `drive.cjs`), shots and
  `report.json` beside them (`shots/`).
- The example page as served: top bar, game box, controls strip. Sideways at 640 by 360 the game box measured 640 by
  212 at y 52 (the spec's real 212 px box); upright small phone 360 by 640 (box 360 by 492); tablet 810 by 1080
  (box 810 by 964). Touch profiles, every press a finger tap (`locator.tap`).
- Seeded before the page opened: a real save made by playing the example (New game, a move, Save 1), then Autosave =
  that save cut in half with the good one under `:before`, Save 1 damaged with nothing earlier, Save 2 a newer format
  (999), Save 3 a good older save. Settings: English and Spanish, each at Normal and at Bigger text 2 with the letters.
- For each of the 12 looks: "Your saves" from the menu's Continue (measured, shot), the Autosave card tapped, the
  question measured and shot, "Not now" tapped (storage read before and after), the card tapped again, the main answer
  tapped (play, storage read). Then a copy whose Continue is the shell's own: Continue tapped, the question measured and
  shot, "Not now" (menu kept, storage unchanged), Continue again, yes (earlier save put back).
- Measured on every list: each card scrolled into view, its name, lines, picture box and bin against the list's room
  and the game box; words broken over lines; the list's 2.2em fades (`theme/classes.ts` `fades`, `fadesBoth`): for
  each card, whether any scroll place shows all its lines clear of both fades. On every question: title, words and
  answers inside the question box and the game box, no word broken, answers 44 px or taller, no overlap, and the
  topmost element at each answer's middle is that answer.
- Graphify (index at de83a0f, the branch's base): `SaveCard.svelte` is drawn only by `screens/List.svelte` and takes its
  fades from `theme/classes.ts`; the rest was read from the files at 468437a.

What passed, all 12 looks: the card's words (English and Spanish), the damaged card with an earlier save pressable and
the one with nothing earlier and the newer one dimmed, both with bins; the question from the list and from Continue
whole and both answers reachable by finger at every size and look, the 212 px box included; "Not now" changes no key
and keeps the screen; yes writes the earlier text back byte for byte, empties `:before` and plays.

## Important

**I1. In the 212 px box at Bigger text 2 with the letters, the damaged card's own words cannot be read at any scroll.**
- Evidence (640 by 360 page, game box 640 by 212, at 468437a): "Your saves" leaves the list 103 px of room; the
  Autosave card is 143 px tall in English and 171 px in Spanish, and the list's bottom fade is 49 px (2.2em at the
  bigger size). Scrolled to the top the fade lies over "This save is damaged." / "An earlier save is kept." (English:
  `shots/small-phone-sideways-212-en-2-letters-list.png`, the second line is under the fade and the third is cut);
  in Spanish only "Guardado automático" and half of "Esta partida está" show
  (`shots/small-phone-sideways-212-es-2-letters-list.png`). Worked out over every scroll place, no place shows all the
  card's lines clear of the fades (`report.json`, "never clear of the list's fade"); the bin and the dashed box are
  cut too. So the one thing the card is for, saying the save is damaged and that an earlier one is kept, is never
  readable in that look. At Normal in the same box, and at every look upright and on the tablet, the card is whole.
- Expected: criterion 7, "The card and the question are whole ... in a real example's 212 px box (640 by 360), at Normal
  and Bigger text 2, with the dyslexia-friendly letters, in English and Spanish: every part inside each box that clips
  it (the card's fade too)", and review focus "The question and the card are whole in the 212 px box at every look".
- Why the journey missed it: `save-cards.spec.ts` case 7 (lines 462 to 513) measures at a 640 by 212 window, but
  `layoutProblems` clips each part to the list before testing it and never asks whether a card fits the list's room
  or sits clear of the fade; and the builder's shots (`/mnt/project-files/step-10-build/verify/box-212-list.png`) are
  at Normal only, with no damaged card in view.
- Fix (bounded, the builder's choice of how): in a short box (the list's `[@container(max-height:16em)]` rules) make a
  save card fit the list's room with its words clear of the fade, for example by dropping the picture or dashed box
  in a short box (it tells nothing on a damaged card) so the words take the row, and a shorter fade there; then add to
  case 7 a check that fails, at 640 by 212 with the letters loaded, when any line of a damaged card cannot be scrolled
  clear of the fades or the card is taller than the list's room. Re-measure the four looks in the 212 px box.

## Nit

- **N1. The same height problem hits ordinary cards, at Normal too.** At Normal in the 212 px box, Save 3 (a good save,
  120 px of lines in a 123 px list with a 37 px fade) is never wholly clear of the fade; at Bigger text 2 every card
  is. This card layout predates step 10 (not re-measured on `main`), so it is reported, not held against this pull
  request; I1's fix will likely cover it. A queue row if it does not.
- **N2. The Spanish question is shorter than the spec's words table.** The branch says "{save} tiene daños",
  "¿Cargar la anterior? {when}" and "Cargarla"; the spec's table says "{save} está dañada", "¿Cargar la partida
  anterior? Guardada {when}" and "Cargar la partida anterior". I put the spec's words into a copy of the build
  (`shots-spec-es/`): at Normal they fit, but at Bigger text 2 with the letters both answers fall out of the box
  (y 211 to 301 in a box ending at 264), so the builder's shortening is needed. Two small things remain: "Cargarla"
  ("Load it") on its own does not say what it loads, and the title says "tiene daños" while the card says "está
  dañada". Fix: correct the spec's words table to what ships, with the reason; optionally use "Cargar anterior" for the
  button if it fits.
- **N3. The 212 px box journey is a 640 by 212 window, not the example's page.** Case 7 sizes the whole window to 640 by
  212; a real example puts that box under a 52 px top bar with a controls strip below. The numbers agree here (same box
  size), but a case on the real page shape would also catch the top bar or strip covering the box. Nice to have.
