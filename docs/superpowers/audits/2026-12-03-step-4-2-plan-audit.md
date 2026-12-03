- Task: plan audit, round 2 (recheck of the round 1 fixes), roadmap step 4.
- Last commit: examined cc47474 (branch `claude/project-thread-j0fjaj`, PR #133), fix diff 43ade80..cc47474; 2026-12-03T02:27Z.
- Next step: none for this auditor; the planner deletes the live-state file and queues the merge.
- Open decisions: D1 stays the owner's (card in the planner's thread).

# Plan audit: roadmap step 4, round 2

cc47474 PASS

Auditor: Opus 5.5, medium, the same thread as round 1 (`2026-12-03-step-4-1-plan-audit.md`). Read only the fix diff
43ade80..cc47474 (the spec and the live-state file), checked against the code at `main` d40c27d.

## Round 1 findings

- **I1, fixed.** Criterion 3 names one source, `settings.defaultBindings()`, giving the layout in use's bindings;
  `access/access.ts` (`putControlsBack`, line 124) and `remap/capture.ts` (`defaults`, line 33) are in "Files, S4-1"
  and Reaches, with `resetAction` as the third reader; S4-1.4 adds the non-first-layout cases. Checked: those are
  the only two readers of `settings.defaultBindings()` in `packages/shell/src` (grep at d40c27d).
- **I2, fixed.** Criterion 7 says `has-pad` turns true within 1 second of the pad's first press. `padStandIn` and
  `unplug` exist in `packages/shell/tests/lib/fixture.ts` and are already used by `inputs.spec.ts` and others.
- **I3, fixed.** Criterion 19 draws the player colours (`--player-N` from `cssVars`, the mark's fill in
  `hud/Mark.svelte`, a player's bar), keeps shape and words so colour is never alone, and adds a HUD shot under two
  palettes with the fill read from the page. `Mark.svelte` and `Hud.svelte` are in "Files, S4-2", part `pieces`.
- **I4, fixed.** Criterion 20's test reads the `contrast-1` and `contrast-2` blocks from `levels.css` (lines 10 to 27
  at d40c27d), lays them over the palette as the page does, and fails if it finds none.
- **I5, fixed.** Criterion 6 holds back the d-pad steps `pad.ts` `poll` makes from the left stick while an action
  waits; S4-1.4 adds a `poll` unit case and a focused-row check in `remap-extras.spec.ts`.
- **I6, fixed.** Criterion 2 holds for every action that has a key in the layout in use, and the generated-runs
  test file carries an action with no keys.
- **I7, fixed.** Criterion 22: the switch is drawn, and Help seeing sets it and says so, only when `document.fonts`
  has a face of the readable family (a pure function with unit cases), with a journey step on a copy without the
  font. CSS `@font-face` rules from `@fontsource` appear in `document.fonts` before they load, so the check does not
  fetch the file and criterion 22's request count still holds.
- **N1 to N5** are written into criteria 11, 7, 16 and 18. **N6** is promised for the commit before the merge.

## New in the fix diff

- `pieces` budget 1175 to 1200 for the HUD lines. The owner's D1 card names no per-part numbers ("about 500 lines of
  new room in all"); the new table gives 500 in the three parts plus 100 in `input`, still the card's size. Nit
  only: if the owner answers D1, the planner's reply names the table at cc47474.
- No new Important finding. The added lines in the Files tables (`access` 3, `settings`/`formats` 50, theme 60,
  HUD 12, presets 8) keep every part under its budget by the spec's own estimates.

## Nits

- **N7.** "Has the readable font" should take the first family from the theme's `fonts.readable` stack (it is a
  CSS list, as `softLook.fonts` are), not the whole string; one unit case covers it.
- **N8.** The D1 note above.
