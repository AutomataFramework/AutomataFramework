8d75997 FAIL

- Task: step 10 Gauntlet critic, the damaged-save card and its question, round 2 of 2 (judging the fix of I1)
- Last commit: judged at 8d75997 (claude/project-thread-lqmz5d, draft #234); round 1 was 468437a FAIL
- Next step: none for this critic (last round). I2 goes to a `queue.md` row, as the spec's Gauntlet line says
- Open decisions: none

# Step 10 critic, round 2: the damaged-save card in the 212 px box

Verdict: **8d75997 FAIL: I1 fixed; 1 new Important (I2), which the fix brought; 2 Nit.** This is the piece's last
round, so under the spec's Gauntlet line ("what a critic still finds then becomes a `queue.md` row and does not hold
the step") I2 becomes a queue row. It does not hold S10-1.

Critic: Opus 5.5, medium. The same spec, criteria and mockup as round 1. Measured 2026-12-16 at about 04:50Z.

## What ran

- Same as round 1, at 8d75997. Framework `pnpm build`; Examples `save-and-come-back` rebuilt against it with Spanish and
  OpenDyslexic (not committed); `drive.cjs` re-run at all 12 looks. Its fade measure now counts a fade only when the
  list's computed `mask-image` draws one, since the fix turns the fades off in a short list. Then one more drive,
  `peek.cjs`, that reads the list's rows and whether a scroll bar takes room. Shots and `report.json`:
  `/mnt/project-files/step-10-gauntlet/critic-damaged-card/shots-r2/`.
- Read the fix: `Screen.svelte` (`faded`: no fades when the list is under 8em tall), `SaveCard.svelte` (the picture is
  `short-box:hidden`), and `save-cards.spec.ts` case 7 (`unreadCards`, the framed example page shape at 640 by 360, and
  the bare 640 by 212 page kept). The spec's words table now carries the Spanish that ships, with the reason.

## I1 (round 1): fixed

- The damaged Autosave card is whole and readable in the 212 px box at every look. At Bigger text 2 with the letters
  it is one row of words with no picture, inside the list's 103 px, and the list has no mask (`mask-image: none`).
  See `shots-r2/small-phone-sideways-212-en-2-letters-list.png` and `...-es-2-letters-list.png`. Upright, on the
  tablet and at Normal nothing changed: all those looks pass, as in round 1.
- The question from the list and from Continue, "Not now" and "Load the earlier save" all pass again at all 12 looks.
  Not now changes no key. Yes writes the earlier text back byte for byte and empties `:before`.
- The new check fails by itself: the builder reports case 7 red on 468437a and green on 8d75997. I did not re-run the
  shell journeys; their 247 passes are the builder's word.

## Important

**I2. In the 212 px box at Bigger text 2, once the fades are gone, "Your saves" can look as if it holds one save.**
- Evidence (640 by 360 page, 212 px box, Bigger text 2 with the letters, at 8d75997): the list's room is y 100 to 203
  (103 px). The damaged card with an earlier save is two lines of words, and its row runs to about y 200. The next row
  starts below 203, so nothing of Save 3, Save 1 or Save 2 shows (`shots-r2/small-phone-sideways-212-en-2-letters-list.png`,
  same in Spanish). The list has no mask, and on the touch profile its scroll bar takes no room (`offsetWidth` 524
  equals `clientWidth` 524: an overlay bar, unseen until a scroll). So nothing on screen says three more saves are
  below. The fix's comment says "its scroll bar says there is more", but on a phone it does not. When the first card
  has one line, the next card's top 15 px do peek (`shots-r2/peek-en.png`). That holds only by chance of height.
- Why it matters: the player in this flow has just lost their newest save. A good Save 3 they cannot see is the
  drunk-grandma rule's "nothing that needs explaining" broken, on the one screen meant to help them. It is new in
  8d75997: in round 1 the bottom fade was the "more below" sign.
- Expected: in the short box, the list still shows that more is below whenever it is: a part of the next card always
  in view, or a small fade or edge that covers no word, or an always-visible sign.
- Fix (bounded, for the queue row): pick one cue for a short list, for example leave the last 0.6 to 0.8em of the
  list's room for the next row's top, or a thin fade under the last whole card's words. Add to case 7 a check that,
  with more rows below, some part of the next row (or the cue) is inside the list's room in the 212 px box at
  Bigger text 2 with the letters.

## Nit

- **N1 (round 1's N1, mostly covered).** In the 212 px box at Bigger text 2 an ordinary card can still be taller than
  the list. In Spanish, Save 3 ("Partida 3", three lines) is 120 px against 103 px of room. Its words all fit at once
  and are readable, but its frame and bin are cut at every scroll (`report.json`). In English, Save 3's bin is cut the
  same way. Readable, so a nit. It can share I2's queue row.
- **N2 (round 1's N2): closed.** The words table matches what ships, with the reason. I accept "Cargarla": the body
  above it just asked "¿Cargar la anterior?", and I measured in round 1 that the longer words do not fit. Not
  Important.
