# Implementation audit: Stage 1b part B, the page around the game (#68), cycle 5 (the merge of #70)

- Current task: recheck of #68 at a96776e, lane 2, cycle 5; only 845510d..a96776e (`main` ea753d7, #70, and one test fix).
- Last commit examined: a96776e (`main` at 83d9fc6). Time: 2026-12-02T03:05:17Z.
- Next step: the builder merges `main` once more (83d9fc6; `docs/superpowers/queue.md` is the only conflict).
- Open decisions: none.

**a96776e PASS**

## What ran, in a cloud container (Node 22.23.5, not the Node 24 `engines` asks for)

| Check | Result |
| --- | --- |
| `pnpm lint`, at 958a989 | pass (349 files) |
| `pnpm knip`, at 958a989 | clean (2 configuration hints only) |
| `pnpm typecheck`, at 958a989 | pass (249 files, 18 Svelte files, 0 errors) |
| `bun test --isolate`, at 958a989 | 446 pass, 0 fail, 77 files |
| `pnpm build`, at 958a989 | pass; `dist/index.js` 278.14 kB (66.98 kB gzip); the debug chunks are unchanged |
| All shell journeys, `small-phone` and `computer`, at 958a989 | 116 pass, 14 skipped by profile, 1 fail: `loop.spec.ts` "the Time chip counts down" |
| `loop.spec.ts` at a96776e (the fix) | 2 pass, run once |
| CI on a96776e | every check run green, browser 1 to 6 of 6 and WebKit included |
| Driven by hand at 958a989, phone, tablet, computer | below |

a96776e differs from 958a989 only in `loop.spec.ts` and a flake record, so the other checks were not run again on it.

## The merge, read with `git show --remerge-diff 958a989`

- Words, setting names, settings (type, checks, first values), host, `Shell.svelte`, `shell.css`, `start.ts`, both layer
  lists, the Playwright projects and `owner-rules.md`: both sides kept, nothing dropped.
- `settings.ts` `decode`: both upgrades kept (a player with settings is not asked the language; Biggest becomes Bigger).
- `formats.ts`: the steps row keeps #70's step counts and gains `when: 'sharp-screen'`.
- The test game: a caught star plays its sound and gives its cue.
- Compiled words: `compile:words` on a96776e gives the committed files (only the machine path in its README differs).

Tests the merge changed, read first; none hides a break:

- `fixture.ts`: the start-up questions are now answered with a dispatched click, so the journeys start as a fresh visit
  does (a real click now makes the screens show mouse names, which is #70 working as meant). The first-visit journeys in
  `page.spec.ts` still press those buttons for real.
- `page.spec.ts`: reads `.popups` where it read `role=status`, since #70's captions line is a status too.
- `presets.spec.ts`: `reopened` after its reload. `presets.test.ts`: the four page settings in its starting settings.

## The Time chip journey

It failed here and in CI at 958a989 ("expected < 0, received 3"): the journey read the chip before its number was
drawn. Sampled every frame from the first frame of play, three runs each on a phone and a computer size, the chip
showed its number (6) from the first frame, so a player never sees it empty. The fix waits for a digit and still asks
for the countdown; the flake is recorded in `docs/superpowers/flaky/2026-12-02-loop-time-chip.md`. Not rerun to green.

## Driven by hand (screenshots in the reviewer's scratch folder, `shots3/`)

- First visit, phone and tablet upright: sideways prompt alone, language alone, flashing-lights dialog alone, then
  the splash and the note. Computer: language, dialog, splash. No button or dialog outside the screen at any step.
- Settings shows Language, Sound, Controls, Accessibility, Phone buzz, Full screen, Show frame count; nothing outside
  the screen and no pop-up over a control on any size.
- Help seeing on (Bigger words, more contrast), then a reload on a phone: the sideways prompt still fits.
- New-version pop-up over the Accessibility screen at Bigger words: no control under it; a pad alone walks the screen
  and reaches "Get it now". In play the music is one copy at 0.6; captions sit low and the pop-ups high, no overlap.
- No console error in any walk.

No finding.

## Before it merges

`main` moved again (#74, #75 at 83d9fc6); `git merge-tree origin/main a96776e` names `docs/superpowers/queue.md` only.
The merge hook wants a PASS naming the new head, so message this reviewer after that merge; a doc-only merge is read
in minutes. It would help if nothing else merges to `main` until #68 is in.

## Nits (none blocks)

- N1, N2, N4, N9, N10 are still open.
- N11. A pop-up sits over the screen's title (Settings, Accessibility) until it is closed; at Bigger words it hides the
  title whole (`shots3/m-computer-popup-over-accessibility.png`). It was so before this merge.
- N12. On a computer the splash says "Tap to skip". From `main`, not this change.
