7f6a4c2 PASS

- Current task: SE-2 (queue row 10-d), the design round for step 10 Episodes and editions. Last look done.
- Last commit: this file only, on Framework branch `claude/project-thread-72y4s2` (no pull request).
- Next step: none of mine. The wrap-up thread rows the leftovers and holds I3 part 2 in its Site row.
- Open decisions: none of mine. Owner looks for the screens page are listed under "Owner looks".

First look: "6fe6b5d FAIL: 3 important" (below). Last look: PASS at Framework 7f6a4c2 with Examples #91 head ff447b0,
scoped by the wrap-up thread's call that I3 part 2 (the Site frame on phones) is held in its Site row.

# Step 10 Episodes and editions: design round

Written 2026-12-16 08:21 UTC. Judged against the approved mockup (https://claude.ai/artifact/SRraQVtwDXDZWBHakpi9q6,
owner "Approved" 02:31 UTC 12-16), the spec's criteria 7, 9 and 11, and the drunk-grandma test.

## Commits seen

- Framework `main` 6fe6b5d (#234), its preview test game.
- Examples `main` 60f0ec2 (#90), `examples/core/one-more-episode`.
- Site `main` 38d879a (#179), the row "One more episode".
- Pin: Examples pins `@automataframework/{2d,core,shell,tools}` at `0.0.1-preview.217.sha-6fe6b5d`; npm's `preview`
  tag for `@automataframework/core` reads `0.0.1-preview.217.sha-6fe6b5d`. They match.

## What was shot

447 pictures, every one looked at (as side-by-side sheets of the four looks). Chromium only, as browser profiles.

- Sizes: small phone 360x640, the example's box 640x360 (212 px game box), tablet 810x1080, computer 1280x720.
- Looks: English, Spanish, each at Normal and at Bigger text 2 with the dyslexia-friendly letters.
- Example, 16 runs of 17 shots (272): cover, menu, each edition, both break lines, play at 0.5 s and 3.5 s in Morning
  and in Night, the leave question, the damaged-save question from Continue, "Not now", play from the earlier save,
  the finished screens (Deluxe, Standard refusal, Coming soon).
- Shell test game, 16 runs (150): Your saves with a damaged card that has an earlier save, one without, beside a
  newer one; the question from the list; delete and save-over questions; Save your game with a damaged slot; the list
  with nothing earlier kept; row 10-cue's Settings and Accessibility in the box.
- Site, 5 widths of 5 shots (25): 360, 390, 640 sideways, tablet, computer.
- Looks apart: Morning reads Stars 0 at 0.5 s and Stars 1 at 3.5 s; Night reads Stars 3 then Stars 4; the square
  moved in both. On the Site row the count also moves 0 to 1.
- Not done: WebKit, real devices, a gamepad. Those are assumed to pass, not tested.

Pictures, sheets, logs and scripts: `/mnt/project-files/step-10-slice-end/design-round/` (`shots/`, `sheets/`, `site/`,
`scripts/`). Sheet names below are files in `sheets/`.

## Important

### I1 (Examples): the stars sit under the HUD chips

- What is wrong: two of the three star spots are in the top band of the picture, where the shell's HUD chips are. On
  a small screen the player cannot see the star they are sent to collect.
- Evidence: `examples/core/one-more-episode/main.ts` line 14, spots (470,110) and (180,90) of 360. In the 212 px box
  and on the upright phone (picture 360x203) at Bigger text 2 with the letters, the star at (180,90) is wholly under
  the "Stars n" chip and the star at (470,110) is a sliver under the episode chip, in both episodes, en and es
  (`ex-box-sheet-03`, `-07`, `ex-phone-sheet-03`, `-07`). At Normal text the star at (180,90) touches the chip in
  English and is half under "Estrellas n" in Spanish. Tablet and computer are clear.
- Expected: every star whole and clear of the chips at every size and text size (criterion 9; the mockup draws the
  stars below the chips).
- Bounded fix: move the spots below the HUD band (y of about 150 or more) in `main.ts`, and add a harness case in the
  box at Bigger text 2 with the letters that no star's box meets a HUD chip's box. Graphify links no test to `main.ts`
  directly; the co-named `tests/examples/one-more-episode.test.ts` and the example's harness cases use the spots.

### I2 (Framework shell, seen in the example): the finished screen's only button cannot be read

- What is wrong: on "Night is not in this edition" (Standard) the one button, Main menu, is an unreadable sliver under
  the list's fade at Bigger text 2 with the letters, in the 212 px box and on the upright phone, en and es. Coming
  soon does the same on the upright phone. The screen looks like a dead end.
- Evidence: `ex-box-sheet-09`, `ex-phone-sheet-08` and `-09`. The screen is
  `packages/shell/src/features/next-episode/next-episode.ts`: it lists "Next episode:" and the name as two text items,
  then the reason, then the button. The mockup draws "Next episode: Night" on one line.
- Expected: one main action readable without scrolling (drunk-grandma test), as the mockup draws it.
- Bounded fix: say the next episode on one line (one text item), which frees a line. Tests it reaches:
  `packages/shell/tests/features/next-episode/next-episode.test.ts`, `tests/journeys/episode-files.spec.ts`. Add a
  small-screens case for the refusal in the 212 px box at Bigger text 2 with the letters, es, that the button is whole
  in view. Then the Examples pin moves past the fix. I did not measure that one line is enough; if it is not, this
  joins row 10-cue (same list, same fade) and I will say so at the last look.

### I3 (Examples pane and Site frame): the edition pane is cut or hidden on the Site row

This is the owner's step 9 card "Fix it with step 10" (03:21 UTC 12-16) and the Site review's P2. Step 9's round did
not count it; here the pane is the example (editions and the break button live in it), so it counts.

- What is wrong and the evidence (`site/log-site.json`, `site-*-sheet`):
  - Computer 1280: frame 662x520, pane 205 px wide, the Deluxe button is cut ("Del") and 39 px of it is off the right
    edge. This is the size most visitors to the Site use.
  - Phone 390: pane 105 px wide, "Standard" cut, the break button wraps to four lines, and the game is so narrow that
    the "Stars" chip loses its number under the episode chip.
  - Phone 360: frame 310x322, the pane gets 21 px at the foot and none of it shows. A visitor cannot pick an edition
    or break a save.
  - Sideways 640 (pane 183 px) and tablet (159 px) are whole.
- Expected: at every size of the device matrix the visitor can read and press both editions and the break button.
- Bounded fix, two parts:
  1. Examples `examples/core/one-more-episode/pane.ts`: stack the two edition buttons whenever the pane is narrow
     (a width rule, about 260 px or less), not only at `max-height: 500px`. This cures the computer cut and the cut
     word at 390. No test is linked to `pane.ts` in Graphify; add a harness case at the Site's computer frame size
     (662x520) that both edition buttons are whole in view.
  2. Site frame: on phones up to about 400 px wide give this row a taller frame so the pane sits under the game, as
     the example does upright by itself. This is the held Site row "Small phone: the examples frame". A new frame
     shape is new UI: a box sketch goes to the owner first (mockup-first rule), touch first.
- Does it block: part 1 blocks this round's pass and is small. Part 2 blocks the pass too, since the owner tied it to
  step 10, but it does not block anything that is live: core examples go live only after steps 10a to 10c. If the
  sketch has to wait for the owner, the wrap-up thread may scope part 2 into its queue row and I judge part 1 alone.

## Known notes, judged

- Row 10-cue: still stands, not re-found. In the box at Bigger text 2 with the letters, Settings shows Language and
  Sound and Accessibility shows two rows, with no sign of more below; "Your saves" shows one card and a dark band
  (`shell-box-sheet-05` to `-07`, shots `10-cue-settings` and `10-cue-accessibility`). Owner look: scroll bar or a mark
  at the foot. Stays held in its row.
- Examples review N4, the mockup differences: all nits, none blocks.
  - Computer pane 397 px (drawn 320) and picture 883x497 (drawn 960x540), with black bands above and below: nit.
  - Top bar and controls strip span only the game's column: owner look (same as step 9's).
  - Upright, the strip sits between game and pane: nit.
  - Stars are circles, the mockup draws star shapes: nit.
  - Sideways, the pane is top-aligned where the mockup centres it: owner look.
- Site review P2: confirmed, it is I3.

## Nits (queue rows, none blocks)

- N1: in the box and on the upright phone at Bigger text 2 with the letters, the question's second answer "Not now" /
  "Ahora no" is a faint ghost under the fade when the question opens from Continue in the example. In the shell's
  test game the same question is whole at every size (`shell-box-sheet-03`, `shell-phone-sheet-02`).
- N2: the example's menu in Spanish at Bigger text 2 with the letters: the main button is half under the fade,
  because the how-to sentence takes four lines (box and phone).
- N3: English question: "Saved Today / 8:12 AM" breaks in the middle of the time, and "Saved ..." is not bold on its
  own line as the mockup draws. Spanish is fine.
- N4: Spanish titles at Bigger text 2 with the letters: the opening "¿" of line one touches the "G" of line two
  ("¿Borrar / Guardado", "¿Guardar / encima"). Older than step 10.
- N5: the leave question's "Salir" is out of view in Spanish at Bigger text 2 in the box. Older than step 10.
- N6: the pane's own words do not grow with Bigger text (page code); upright phone and tablet leave the lower half of
  the pane empty.
- N7: on the computer the save-over question's second button is about 2 px wider than the first.

## What passed

The damaged card ("This save is damaged." / "An earlier save is kept."), the plain damaged card, the newer card, the
question from the list, the delete and save-over questions and "Save your game" with a damaged slot are whole and as
drawn at all four sizes and all four looks in the shell's test game. The example's cover, menu, both break lines,
play, the earlier-save round trip and the Deluxe finished screen are as drawn on tablet and computer. The Site row's
link is whole at every width.

## Owner looks (for the screens page)

1. Row 10-cue: scroll bar or a mark at the foot of a short list.
2. Top bar and strip over the game's column only.
3. Sideways pane top-aligned or centred.
4. The Site frame's shape on a small phone (I3 part 2), as a sketch before it is built.

## What the last look needs

Once I1 and I3 part 1 are on the Examples preview, I2 on a Framework preview (and the pin past it), and I3 part 2 on
the Site preview or scoped out: play in the box and on the phone at Bigger text 2 with the letters, en and es, both
episodes (stars clear of chips, looks apart); the Standard refusal and Coming soon screens at the same looks; the
Site row at 360, 390 and computer.

## Last look at Framework 7f6a4c2, Examples ff447b0

Written 2026-12-16 11:14 UTC. One round, on what the fixes touched.

- Commits: Framework `main` 7f6a4c2 (#238, read from GitHub). Examples draft #91 head ff447b0 (open, not merged),
  shot on its preview `pr-91-automata-examples-preview`; the wrap-up thread says it pins
  `0.0.1-preview.219.sha-7f6a4c2`, and the new shell words show on that preview. Site unchanged at 38d879a.
- Shot: 204 pictures of the example on #91's preview: the 212 px box, the upright phone 360x640 and a window the
  size of the Site's computer frame (662x520), en and es, Normal and Bigger text 2, 17 shots each. All 12 runs
  finished with no failed stage and no console error. Looked at by eye: play in both episodes, the leave question,
  Coming soon, the Standard menu and the Standard refusal on the box and the phone at all four looks (sheets 03, 07,
  08, 09 of each), and three of the frame-sized pictures. The other pictures were shot, not looked at.

Findings:

- I1 fixed. Stars at (470,160) and (250,165) sit whole under the chips' band, clear of both chips, in the box and on
  the upright phone, Morning and Night, en and es, Normal and Bigger text 2. Looks apart: Stars 0 to 1 in Morning,
  3 to 4 in Night; the square moved.
- I2 fixed. "Next episode: Night" is one line, the reason reads "Not in your edition." / "No está en tu edición.",
  and Main menu is whole and readable on the Standard refusal and on Coming soon, in the box and on the phone, at
  all four looks.
- I3 part 1 fixed. At 662x520 the pane is still about 205 px, and Standard, Deluxe and the break button stack and are
  whole, en and es. Not seen inside the Site's own frame: the Site embeds the main preview, which does not have #91
  yet. See it there once #91 merges.
- I3 part 2 not fixed, scoped by the wrap-up thread into the Site row "Small phone: the examples frame" (360 and 390,
  sketch to the owner first). It stays a known gap: on those phones the Site row hides or squeezes the pane.

A correction to the first look: in this example the dyslexia-friendly letters do not come on. Seeding
`readableFont: true` leaves the shell's font at Noto Sans (probed on #91 with `scripts/probe.cjs`; the first look's pictures of main show the same letters). So every
example picture named "bigger2-letters", first look and last, is Bigger text 2 with the usual letters. The shell
test game's pictures do show the letters. Whether this example should offer the letters is a queue row, not judged
here; with them on, the box and phone screens above would need one more look (the wrap-up thread's known leftover on
the upright phone's next-episode words belongs with it, in row 10-cue).

New nits seen: on the upright phone in Spanish at Bigger text 2 the "Estrellas n" and episode chips touch; the menu's
main button in Spanish at Bigger text 2 is still half under the fade (N2); the leave question's second answer is
under the fade at Bigger text 2 (N5, also in English).

Not done: WebKit, real devices, a gamepad, the Framework test game again (its screens were not touched by the fixes
except the next-episode screen, seen through the example). Assumed to pass, not tested.
