**dd7b061 FAIL: 2 important**

- Task: recheck of the Stage 1c spec fixes for plan audit 1 (PR #66), reading only `git diff 1cfd155..dd7b061`.
- Last commit examined: dd7b061 (branch `claude/project-thread-strg0b`).
- Next step: the spec author fixes R1 and R2; this auditor rechecks only those lines.
- Open decisions: none for the owner.

Rechecked 2026-12-02 00:36 UTC by Opus 5.5, medium, the same auditor as round 1.

## Round 1 findings

| Finding | Status | Note |
|---|---|---|
| I1 cutscene hash | Not fixed: see R1 | The new wording compares at the same tick, but the skipped run runs `update` for the remaining ticks and the watched run does not |
| I2 unowned files | Fixed | `parts.ts` registry (Service Locator), `tick.ts` shared by U1 and U3, the one `load` line in `saves.ts` `rebuild` shared with 1e #67, `api.ts` and 2d `stage.ts` owned by U2; `stats()` spreads `stage.stats()` |
| I3 scene query | Fixed | `SceneQuery` passed to `camera3d`, `physics.sceneQuery(state)` fills it, no-query fallback defined |
| I4 trackpad and mouse | Fixed, but see R2 | Gestures in `3d/camera/gestures.ts` through `stage.connect(touch)`, trackpad `wheel` with and without `ctrlKey`, criterion 2 covers it, no change to `input/` or `touch-controls/` |
| N1 to N5 | Fixed | Type Object; dirty flag described; owner's first publish listed; Klipp cited from the roadmap and added to `this-repo` by the build; reduced motion noted |

## Findings

### R1. Skip-then-play-on still differs from watching whenever the game moves on its own

- UNIT: Cutscenes section, criterion 7. TAG: Important.
- REQUIREMENT: criterion 7 and the spec's claim "reach the same state, tick included, by construction".
- REASON: while watching, `step` adds 1 to `tick` but calls neither `game.update` nor any part's `step`. After a skip
  at tick k, "the steps after it run `game.update` as usual", so the skipped run gets `endsAt - k` extra `update`s and
  physics steps that the watched run never had. A body still falling, a game timer or anything `update` does with no
  input makes the two states differ at the same tick. The criterion only passes if the fixture happens to be at rest,
  which makes the hardest test the easiest to fool.
- EVIDENCE: the diff's Cutscenes paragraph ("`step` still adds 1 to `state.tick`, but it calls neither `game.update`
  nor any part's `step`" and "the steps after it run `game.update` as usual"), and criterion 7 ("then stepping with no
  input until the tick watching would end on").
- EXPECTED: skip sets `state.tick` to `endsAt` (the ticks the cutscene would have taken pass at once, with no
  `update` and no part `step`, exactly as watching does), applies the remaining `set`s and clears `state.cutscene`.
  Criterion 7 then compares `hashState` right after the skip with `hashState` at the end of watching, with no stepping
  in between, and the fixture has a body moving when the cutscene starts so a game at rest cannot pass by accident.
- FIX: the Cutscenes paragraph and criterion 7 only.

### R2. The default `skip` bindings are the shell's pause keys

- UNIT: Input paragraph (`controls3d`). TAG: Important.
- REQUIREMENT: criterion 8 (the `skip` action on pad and keys) and the shell journey "Splash to menu to play to pause
  to menu" in `docs/superpowers/features.md`.
- REASON: `controls3d` binds skip to "the Start or B button and Escape". In play, the shell sends `pause` on Escape
  (`shell/src/features/screens/Shell.svelte` line 83) and Start pauses (`padPress`, "Start pauses or goes on");
  `shell/src/features/remap/remap.ts` keeps Escape from being given to any action. Pressing Escape or Start in a
  cutscene would pause the game, not skip, and remapping could never put skip on Escape.
- EXPECTED: skip's defaults avoid Escape and Start (for example Enter or Space, and the pad's A or B), and the pause
  menu, which a player reaches with Escape or Start during a cutscene, shows a "Skip" button too.
- FIX: the Input paragraph's default bindings, and one line on the pause menu in U6's scope.

## Verdict

dd7b061 FAIL: 2 important (R1, R2). I2, I3, I4 and the nits are fixed.
