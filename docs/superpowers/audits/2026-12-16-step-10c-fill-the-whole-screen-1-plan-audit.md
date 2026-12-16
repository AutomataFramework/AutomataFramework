**d3e6a75 PASS**

- Current task: recheck of plan audit 1 for step 10c, done
- Last commit examined: d3e6a75 (branch `claude/project-thread-ttiog8`), the fix on top of fa011dc and 79d27f4
- Next step: none; the planner opens the pull request
- Open decisions: none; the owner answered D1 "Yes, as drawn" (fa011dc)

# Step 10c, Fill the whole screen: plan audit, round 1

Auditor: Opus 5.5, medium, a fresh thread. Started 2026-12-16T03:15Z (from `date`).

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

## What was read and run

- The spec at ac1a2a5 (the only other file on the branch is its live-state file); the mockup's source,
  `/mnt/project-files/step-10c-mockup/index.html` (https://claude.ai/artifact/7LxZP4jjGxju16EtWXGcZj); queue row 10c
  on `main`.
- Graphify (index de83a0f, the current `main`): callers of `touchActions` (`state.ts` `createTouchState`,
  `layout.test.ts`), `takePicture` (`play/session.ts` `createSession`, `picture.test.ts`) and `screenSize` (none
  indexed; a search finds only `renderer.ts` and `2d/src/index.ts`). All match the spec's Reaches.
- Searched at de83a0f: `safe-area-inset` is on exactly thirteen lines, in `hud.css` (6), `replay.css` (6) and
  `theme/classes.ts` (1), as the spec says. Readers of `pointAt`, `fit(`, `needsTurning`, `fitAboveBar`,
  `popupsPlace`, `TouchPlace` and `touch-controls/layout`: all named in Reaches (`controls-screen/Layouts.svelte`
  matched only on `./layouts.ts`, not a reader).
- `bun scripts/check-line-budgets.ts` at de83a0f: every count in the spec's parts table matches (touch 457 of 460,
  start 696 of 700, look 550 of 550, saves 346 of 350, screens 587 of 600, 2d 802 of 1200, core/content 750 of 800).
- Code read: `renderer/fit.ts`, `stage/stage.ts`, `renderer.ts` (`screenSize` throws "Drawing has not started"),
  `watch/watch.ts`, `start/start.ts` (the fit's three lines), `page/sideways.ts`, `strip/strip.ts`,
  `touch-controls/layout.ts`, `settings/settings.ts` (`TouchPlace`, `touchSizes` 0.75 to 1.5), `access/presets.ts`,
  `hud.css`, `layout.test.ts`, the starter's `game.ts` (it draws with `clear2D()`).

The spec is thorough and its facts hold. Every part of row 10c maps to a criterion; each criterion names a check;
the calls beyond the row (`screenSize` kept, `view2D` new, `grows` in `automata.json`) are argued and keep games that
read nothing new unchanged; the owner's rules (fill sideways, upright preferred, HUD to the real edges, never
stretch, touch first, several buttons) are each met by a named criterion; KISS, DRY, YAGNI, SOLID and separation of
concerns are applied with specifics. One gap blocks.

## Findings

### I1 (Important): criterion 12 weakens the "never meet" check and leaves the "Help with buttons" preset unchecked

- UNIT: criterion 12 (and criterion 11), `touch-places/places.ts`, `access/presets.ts`.
- TAG: Important.
- REQUIREMENT: CLAUDE.md, "Limits": never weaken a criterion; "A change does not quietly edit its own check"; row 4-o
  (no two controls meet). Owner: touch is first-class.
- REASON: today's test checks every control size; the spec checks only the first size and one size bigger, while the
  accessibility preset still sets every control to the biggest size, now with six buttons.
- EVIDENCE: `packages/shell/tests/features/touch-controls/layout.test.ts:76` and `:101`, "first places: 8 px or more
  ... at every box and size (4-o)", loop over every one of `touchSizes` (0.75, 1, 1.25, 1.5), leaving out only a short
  box with four buttons above size 1. Spec criterion 12: "with every control one size bigger the same holds wherever
  the test's own written list says it fits". `access/presets.ts:25-26,60`: the `buttons` preset sets every place to
  `biggest` (1.5). With criterion 10 ("a bigger or smaller size moves nothing") and six buttons from a fixed corner
  place, 120 px buttons and a 156 px stick will overlap on the small phone upright and in a short box, and no
  criterion or journey looks at it. `presets.spec.ts:77` checks only two sizes, with the four-button game. The preset
  also flattens criterion 11's "one big, the rest smaller" to one size.
- EXPECTED: the spec says what the preset does with corner places and up to six buttons, and the check covers every
  size a player can reach, the preset's included. If some box and count cannot fit at a size, that is an explicit,
  named exception, with what the player gets instead.
- FIX: in the spec only. Either (a) criterion 12 keeps today's coverage, every size of `touchSizes`, with the written
  list of the cases that do not fit, plus one clause on what happens there, for example the preset's size held at
  the largest that fits that box and count, or the places spread out from the corner as the size grows; or (b)
  criterion 12 names the change from 4-o's "every size", with why, and adds a criterion for the `buttons` preset with
  six buttons. Either way, add a case to `presets.spec.ts` (or `touch-forgiving` case 15) with six buttons on the
  small phone upright and in the 212 px box, the preset on: no two controls meet. Also say whether the preset keeps
  the main button bigger than the rest. Files: the spec only.

### N1 (Nit): the parts table leaves out `play`, which is full

- `play` is 350 of 350 (`check-line-budgets.ts`), and part b changes `play/session.ts` (its call to `takePicture`,
  "Files, S10c-1", 4 lines with `picture.ts`). The parts table does not list `play`. The spec's "split, never ask"
  covers the builder, but the table says it was counted. Add a `play` row: `takePicture` reads the part's place from
  the stage object, so `session.ts` does not grow, or `play` is split.

### N2 (Nit): the editor's grid lines belong to nobody

- Criterion 16 moves the editor's grid from 4% of the stage to 8 px from the control's corner. The grid is drawn by
  `.automata-shell .touch .grid` in `hud.css` (lines 125 to 132, "a line every 4% of the stage"), which is neither a
  safe-area line (part b) nor a `.pad` rule (part c). Give it to part c in the ownership table.

### N3 (Nit): on an example page, a side behind the top bar or the strip still gets the inset

- Criterion 6 sets all four variables from `env()` when the shell's root is the page's body. On an example page the
  game box sits under the top bar and above the strip (`start.ts` `box.style.top = bar.height`, `strip.ts`), so upright
  on a notched phone the HUD and thumb room lose the 47 px top and 34 px bottom inset a second time. This is how
  `hud.css` behaves today, so nothing gets worse. A one-line fix in the spec: a side covered by the top bar or the
  strip has 0. Case 1 of `fill-the-screen` could add the example's layout.

### N4 (Nit): the mockup's sizes differ a little from the spec's

- The mockup draws the main button at 84 px, the others at 64 and the short box's stick at 88. The spec uses the sizes
  there are: 80, 60 and 78 (104 at 0.75). That is fine as a call. Say it in "Calls made in writing", so the owner's
  "as drawn" is not read as those exact pixels.

## Checked and found sound (no finding)

- `viewOf` (criterion 1): one scale both ways, a whole number for pixel art at 1 or more, and `fitScale` kept under it
  with the old-shape case. The property case pins down what "never stretch" and "the part always seen is whole" mean.
- Determinism (criterion 5): `view2D` throws like `screenSize` with no renderer, and the replay hash is read on three
  box shapes. The game's update stays blind to the screen.
- Edge fill (criterion 3): it matches the mockup (blur, 70% brightness, cover). It falls back to the background colour
  where WebKit reads back clear, and a spy shows a game that grows both ways does no edge-fill work.
- Thumb room upright (criterion 14) matches the mockup's rule (276 px only when the part still fits) and is computed,
  not fixed.
- Old kept layouts are dropped through `isPlace` (`settings.ts:99`), checked per key, so no other setting is lost.
- Units, waits and ownership: S10c-2 and S10c-3 wait on npm `preview` and the Examples Worker, and step 10a's wait on
  S10c-1 matches #227. Queue edits are held until #227 merges, so the two never edit the same rows.
- Review focus, edge cases (a turn mid-load, mid-press, with the editor open; slow network; WebKit on `tablet`) and
  the slice end follow `staged-path` and step 10's model.
- Graphify: the spec read 0324279. The index is now de83a0f, and `main` moved only in docs (#228: queue,
  owner-rules, an audit), so no code reader was missed.

## Verdict

FAIL: 1 important (I1). Recheck: only the spec's change for I1, and N1 to N4 if the planner takes them.

## Recheck at d3e6a75

Old line 1: `**ac1a2a5 FAIL: 1 important**`. Read at 2026-12-16T03:20Z (from `date`): only `git diff 79d27f4 d3e6a75`
(the spec and its live-state file). fa011dc changed only the D1 lines and is not judged here.

- **I1: fixed.** Criterion 12 now has three pure rules in `touch-places/places.ts`:
  - `grown`: the whole layout grows or shrinks around its corners, with `across` and `up` scaled, so it keeps its
    shape.
  - `shown`: a layout is shown at the biggest size that fits. A kept layout is never rewritten.
  - The first places must hold with no exception.

  The test covers every size a player can reach (minus one, plus one and plus two levels, and the preset), for every
  count and box. Nothing may meet and no control may be under 44 px. Today's cover of one to four buttons at every
  level is kept, with its one exception (a short box with four buttons). For five and six buttons the cases held
  smaller are a written list. Nothing is narrowed. "Help with buttons" now uses `grown`, so the main button stays one
  size bigger from three buttons up. `presets.spec.ts` gets a six-button case on the small phone upright, in the
  212 px box and sideways, with the sizes measured, and puts everything back when turned off. Criteria 10 and 11
  follow ("changing one control's size in the editor moves nothing"; the test decides the first places' numbers).
  The new journey case shows in Reaches, Files, the ownership table and plan step c.1/c.2, and the budgets are
  updated (`touch-places` 175 of 200, `access` 390).
- **N1: fixed.** There is a `play` row: `takePicture` reads the part's place from the stage it is already handed,
  with no line added, or the part is split.
- **N2: fixed.** Part c now owns the editor's `.grid` lines.
- **N3: fixed.** In criterion 6, a side that the top bar or the strip covers is 0, and case 1 measures it.
- **N4: fixed.** A line under "Calls made in writing" says the mockup's pixels are not the build's sizes.

The fix brings in nothing new to find: the rules are pure and tested in Node, and they reuse the sizes there are
(KISS, DRY).

**d3e6a75 PASS**
