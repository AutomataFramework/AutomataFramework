f991975 PASS

# Step 10c, part a (the picture), Gauntlet critic A, round 1

- Task: judge part a (criteria 1 to 4) of Framework PR #239 at head f991975 (branch claude/project-thread-6d4ods).
- Last commit: f991975 (judged); this file only.
- Next step: none; the lead posts the verdict.
- Open decisions: none.

Critic: Opus 5.5, medium, read-only. Read: CLAUDE.md, the spec
`docs/superpowers/specs/2026-12-16-step-10c-fill-the-whole-screen-design.md` (criteria 1 to 5, Files), the mockup's
approval, and the diff 6fe6b5d..f991975 of `packages/core`, `packages/2d`, `packages/tools`, `packages/create-automata`.
Graphify (index at de83a0f): `openStage2D` has two callers, `run`'s `start` and the shell's `begin`, and
`setResolution`'s one caller was the stage, so dropping it reaches nothing else.

## What ran, at f991975

| Check | Result |
| --- | --- |
| `bun test --isolate` on 2d `renderer/`, `stage/edge.test.ts`, tools `check/grows.test.ts` | 32 pass, 0 fail (6768 expects; includes the 500-box fixed-seed property case) |
| Playwright `small-phone`: 2d `stage/` and `run/` specs | 15 passed |
| Playwright `computer`: `tools/tests/journeys/newcomer.spec.ts` (the starter made, played, saved, loaded) | 1 passed (55 s) |
| Playwright `computer`: `shell/tests/journeys/fill-the-screen.spec.ts` | 12 passed, 2 skipped (touch-only cases) |
| `pnpm lint`, `pnpm typecheck`, `bun scripts/check-line-budgets.ts` | clean; 2d 1055 of 1200, core/content 753 of 800 |
| Critic's own drive (scratch spec, deleted, not committed): a 320 by 180 game drawing ground across `view2D()`, its part always seen in green, red at 0, 0 and yellow at 310, 170; at 640x360, 780x360, 360x640 and 1024x768, for `grows` both, wider, taller and none, smooth and pixel art (32 cases), desktop context at scale 1 | 32 passed |

The drive read drawn pixels from screenshots, not CSS:

- **No black bars.** All four corners of every one of the 32 shots are the game's ground (32,96,160), its part
  (64,192,64) or the edge fill (44,133,44 / 22,66,111: the picture at 70% brightness). None is black.
- **The part always seen is whole.** In every case `origin` is at or inside the box and `origin + size * scale` is
  inside it; the red pixel at the game's 0, 0 and the yellow at 310, 170 sit exactly where `view().origin` and
  `scale` put them, so the moved origin holds for both smooth and pixel art.
- **Grows per way.** 780x360 `both`/`wider`: view -35..355 across, canvas covers 780. 360x640 `both`/`taller`: view
  -195..375 down. `taller` sideways and `none`: canvas 640 wide at left 70, edge fill at the sides. Pixel art: scale
  2, 1 or 3 (whole), canvas starts at -1 px and runs to 1026 where it grows (clipped by the box).
- **Edge fill is soft.** Shots `none` 360x640 and `taller` pixel 1024x768: a blurred, darker copy of the game's own
  picture (red and yellow smudges visible at the sides), not black and not the sharp picture.

## Criteria

1. **PASS.** `viewOf` is pure, one scale both ways, whole scale for pixel art at 1 or more, canvas covers the box
   along growing ways and is centred in `keep` otherwise, `view` rounded out. Table rows and the property case pass.
2. **PASS.** `fit(width, height, keep?)` places and sizes the canvas, the stage moves the game's 0, 0 to the part's
   top left (`stage.position.set(-drawn.left, -drawn.top)`), `view2D()` exported, `screenSize()` unchanged,
   `pointAt` gives pixels outside the part too, resize only on change (Dirty Flag; 60-frame spy test passes), `run`
   uses the whole window as `keep`.
3. **PASS.** `edgeFill2D` 64 px wide, at most 4 a second, copied in the frame's task, blur 12 px and brightness 70%,
   cover with one scale plus a bleed, background colour when the read throws or is clear; no second canvas for a
   game that grows both ways (stage spec and the drive).
4. **PASS.** `grows` in the manifest schema, optional, default `both` in the stage; `automata check` names a wrong
   value in plain words with the four ways; core's README says what `size` and `grows` mean and that `update` never
   reads the view; the starter draws its floor across `view2D()`, its page has `viewport-fit=cover`, and the
   newcomer journey builds and plays it.

## Important findings

None.

## Nits (not blocking; queue rows only if the lead wants them)

- **N1, run.ts doc comment over the width.** `packages/2d/src/features/run/run.ts:34` is about 190 columns (the
  formatter does not wrap comments). Expected: wrapped at 120 like the rest of the file. Fix: re-wrap the comment.
- **N2, the newcomer journey finds a square to within a game pixel.** `newcomer.spec.ts` `onScreen` counts from
  `view.left`/`view.top` (rounded out) instead of the exact `origin`, so on a smooth game it can be up to `scale` px
  off (about 3 px on a computer). Harmless for a 16 px square. Fix, if wanted: the test API's `view()` also gives
  `origin` (it is in `Shown`), and the journey counts from it.
- **N3, pixel art on a way that does not grow sits at a half pixel.** `along` puts the canvas at `origin`, which is
  `(keepLength - size * scale) / 2` and can end in .5 (an odd remainder, e.g. a 781 px box), so the pixelated canvas
  can land between screen pixels. Not seen in the four sizes judged (all whole). Fix, if wanted: round `origin` down
  when `wholeSteps`, with a table row.
- **N4, spec wording.** The renderer is sized to `drawn` (the exact game pixels the canvas covers, fractional on a
  smooth game) rather than `view`'s whole-pixel width; `view` holds `drawn`, so what a game is told still covers
  every drawn pixel. Fine as built; the spec's sentence could say so.

## Not done, and why

- The starter itself was not driven at all four sizes: the newcomer journey plays it at the `computer` size only;
  the critic's drive used a game drawn the starter's way (ground across `view2D()`) on the same stage at all four.
- `tablet` (WebKit) not run here; CI decides it.
