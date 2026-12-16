f991975 FAIL: 1 important

# Step 10c, part b (the safe box): Gauntlet critic B, round 1

- Current task: critique part b of Framework #239 (criteria 5 to 9, edge cases, 18's frame time) at f991975.
- Last commit: this audit file (on claude/project-thread-gcnthf).
- Next step: the lead's builder fixes I1; this critic rechecks only that fix (round 2 of at most 2).
- Open decisions: none.

Critic: Opus 5.5, medium, read-only, fresh context. Judged at f991975 (branch claude/project-thread-6d4ods), read
2026-12-16T09:45Z. Read: CLAUDE.md, gauntlet, review, visual-check, REVIEW.md, the spec (criteria 5 to 9, 18, the
edge cases, review focus), the PR body, the diff 6fe6b5d..f991975 for part b's files. Graphify was not called for a
new impact query: the PR's Reaches already lists Graphify's answer (index de83a0f) and every part b file was read
whole here.

## What ran (all at f991975, this container, Chromium; tablet/WebKit is CI's)

- `bun test --isolate` on safe-box, fit, page, save-picture, play, 2d no-screen, architecture: 68 pass, 0 fail.
- `fill-the-screen.spec.ts`, `small-phone`: 12 pass, 1 skip (criterion 5, computer only), 1 FAIL: "a stick held
  while the phone turns ... does not keep walking" (expected 77.8, got 104.8). That case is part c's and already
  with builder C; not counted against part b.
- `fill-the-screen.spec.ts` + `replay.spec.ts` + `page.spec.ts`, `computer`: 54 pass, 5 skip (profile skips), 0 fail.
  Criterion 5's journey passes: the replay ends on its own hash on 640x360, 780x360 and 360x640.
- My own throwaway journey (not committed): the test game with `?touch` and the page's `--automata-safe-*` set as in
  case 1, in English at text 0 and Spanish at text 2, on four notched phones, play then the replay; every HUD chip,
  pad, pop-up, the replay bar, its buttons, the film buttons and the part always seen measured against the safe box,
  and each screen shot. Plus a framed example (top bar + strip) held upright at 360x780 with a 47/34 notch.

## Measured

| Phone (insets L/R/B or T/B) | Play: outside the safe box | Replay: outside the safe box |
| --- | --- | --- |
| 780x360 (47/47/21), en 0 and es 2 | none | none |
| 720x360 (44/44/21), en 0 and es 2 | none | the replay bar, at x 40 (safe box starts at 44) |
| 640x360 (40/40/21), en 0 and es 2 | none | the bar at x 8; its Pause button at x 16; the speed button at 568..624 (en) / 527..624 (es) |
| 360x780 (T 47, B 34), en 0 and es 2 | none | none |

The part always seen was whole inside the safe box in every row (e.g. 640x360 replay: left 75.6, width 488.9).
Framed, upright, notched: `--safe-top` and `--safe-bottom` compute to `0px`, the probe equals the box (0, 52, 360,
632): the top bar and strip sides keep no second notch. Good.

## Important

**I1. The replay bar's sides do not read the safe box (criterion 6).**
- What: `.replay-bar` in `packages/shell/src/features/screens/styles/replay.css` is centred on the whole box with
  `min-width: min(calc(100% - 16px), 640px)` and `max-width: calc(100% - 16px)`; no `--safe-left/right`. Its top
  reads the safe box (through `--replay-top`), its sides do not.
- Evidence: the table above. At 640x360 with a 40 px notch each side the bar spans 8..632 and the Pause button sits at
  x 16 and the speed button ends at x 624, both under the notch. At 720x360 / 44 px the bar's edge is 4 px in.
  Case 1 passes only because its one sideways phone is 780 wide, where 640 px centred clears 47 px.
- Expected: criterion 6, "the replay's parts read the variables" and "the replay's buttons are whole inside the safe
  box", on any notched box, not only at 780.
- Bounded fix: in `replay.css` centre the bar in the safe box and bound it by it, e.g. `left: calc(50% +
  (var(--safe-left, 0px) - var(--safe-right, 0px)) / 2)` and `100% - 16px - var(--safe-left, 0px) -
  var(--safe-right, 0px)` in both `min-width` and `max-width`; add a case 1 row (or a second sideways phone) at
  640x360 with 40 px sides that measures `.replay-bar button` inside the safe box, seen failing first.

## Nits (not blocking)

- N1. Case 1 does not run with the top bar and the strip on, though criterion 6 says it does. The behaviour is right
  (measured above), but the `covered` read from the box's inline `top`/`bottom` in `safe-box.ts` has no journey;
  a framed upright case with the notch would hold it.
- N2. `safeClass`'s comment says it is "the class of a part that fills the safe box (the HUD, the touch controls)";
  only the probe carries it. Say it is the probe's class.
- N3. `Popups.svelte` finds the safe box by querying the probe in the DOM, where the spec says `popupsPlace`'s stage
  reads the `safeBox` store. It works (pop-ups measured inside on every row); the store would keep one source.
- N4. `fitAboveBar` with thumbs calls `stage.fit` up to three times per fit, so the renderer may be resized twice on
  one resize event. Only on resize, never per frame; a pure "which keep" step before one `fit` would avoid it.
- N5. Criterion 18's median frame time (main vs branch, small phone) is not yet in the body, and criterion 5's box is
  unticked though its journey passes on `computer`. Both owed at the body rewrite.

## Noted, not this part's (report only)

- In a replay the no-graphics-card pop-up sits over the replay bar's buttons (640x360 sideways and 360x780 upright):
  `Popups.svelte`'s `around` names the pads and HUD chips, not `.replay-bar`. Same `around` on main, so most likely
  older than this PR; worth a queue row.
- A framed example on a page with a top notch: the top bar's own title sits in the notch's 47 px (the bar is outside
  the game's box). On the Site the game is in a frame, where `env()` is 0, so this reaches only a game page with a
  top bar opened alone.

## Verdict

f991975 FAIL: 1 important (I1). Criteria 5, 7, 8 and 9 hold on what ran; 6 holds except the replay bar's sides.
