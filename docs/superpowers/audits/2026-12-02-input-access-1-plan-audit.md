- Current task: plan audit of PR #70 (Stage 1b part A, input and accessibility), short plan in the PR body.
- Last commit examined: 685af8b (PR head), 2026-12-02 01:20 UTC.
- Next step: none; the implementation review is its own file (`-1-implementation-audit.md`).
- Open decisions: none.

# Plan audit 1: input and accessibility (PR #70)

**685af8b PASS** (two gaps carried into the implementation review, where they are checked against the code)

Auditor: Opus 5.5, medium. Read from `main` (350fd90): `REVIEW.md`, `docs/superpowers/features.md`. Read from the PR
body at 685af8b: acceptance criteria 1 to 7, `## Plan (short)`, `## Reaches`, "Existing tests changed".

## What holds

- **Every criterion has a part of the plan and a named check.** 1 and 2: `listenToMouse` plus `inputs.spec.ts` and
  `mouse.test.ts`. 3: remap capture plus `remap.test.ts`. 4: `presets.ts` plus `presets.spec.ts`. 5: `cues/` plus
  `cues.test.ts` and `cues.spec.ts`. 6: `narrate.ts` plus `cues.spec.ts`. 7: feature-map rows, line budgets, knip.
- **Design patterns fit and are named** (owner rule, gameprogrammingpatterns.com): Command for bindings (actions stay
  commands, inputs map to them, so a remap changes only the map); Event Queue for cues (the game writes, the shell
  drains once a frame and decides how to show them, so `update` stays pure of the DOM); Observer for access following
  the settings store and the bus; a Strategy table for presets.
- **Old saved data still reads:** `mouse` is optional on `Action` and `Bindings`; decode fills it from the game's
  defaults. No migration.
- **The game author API stays additive:** `readInputs` gains an optional `surface`; `cue` and `takeCues` are new.
- **Shared-file overlap with #67 and #68 is named** (compiled/, messages, settings). Second to merge regenerates
  `compiled/`.
- **Lane 2 is right:** `packages/core/`, `packages/shell/`, a content schema and the kept settings shape.

## Gaps the plan leaves open (checked in the implementation review)

1. **"Turned off puts back only what it changed" (criterion 4)** has no mechanism in the plan: "a table of what each
   preset changes on and off" does not say where the values before the preset are kept. Resetting to first-visit
   values would undo the player's own earlier choices. See implementation finding I1.
2. **"While the game takes scrolls and right clicks, the page neither scrolls nor opens its menu" (criterion 2)**:
   the plan does not say whether "the game takes" means the controls file or the player's bindings. Remapping
   (criterion 3) makes them differ. See implementation finding I2.
