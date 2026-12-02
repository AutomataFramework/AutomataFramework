- Current task: recheck of the review 1 fixes on PR #70 (input and accessibility).
- Last commit examined: 4c5e48f (PR head), 2026-12-02 01:35 UTC.
- Next step: none for this reviewer; the merge waits for the owner's preview check.
- Open decisions: none.

# Implementation review 2 (recheck): input and accessibility (PR #70)

**4c5e48f PASS**

Reviewer: Opus 5.5, medium, the same reviewer as round 1. Only the fix diff was read: 9206fca..4c5e48f (11 code and
test files, plus the deleted live-state file).

## What ran (at 4c5e48f, in this container)

- `pnpm build`, `pnpm lint`, `pnpm typecheck`: pass.
- `bun test --isolate` on `mouse.test.ts`, `presets.test.ts`, `settings.test.ts`: 29 pass, 0 fail.
- The new mouse test run against the round 1 `read.ts` (685af8b): it fails, so it catches I2 on its own.
- Journeys `look`, `presets`, `inputs` on Chromium small phone and computer: 33 pass, 6 skipped, 0 fail.
- Real browser, small phone 360x640, through the real screens: see P1 and P2 below.

## Findings from round 1

| Finding | Fix | Check | Result |
| --- | --- | --- | --- |
| I1 preset off lost earlier choices | `presetKept` keeps what each preset replaced and what it set; off puts back only where the setting is still what the preset set | `presets.test.ts`: text 3 and contrast 2 come back; tap and a size 1.25 control come back; a choice made after the preset stays. `presets.spec.ts` now expects text 1 (the player's own step) after off | fixed |
| I2 page menu and scroll followed the file, not the bindings | `listenToMouse` reads player 1's live `bindings[0].mouse` at each event | new `mouse.test.ts` case: right click remap keeps the menu, scroll remap keeps the wheel, and each is given back when remapped away; fails on 685af8b | fixed |
| I3 live-state file | deleted | not on the branch at 4c5e48f | fixed |
| P1 blank step signs at Most contrast | `.contrast-2 .step` words set to `--words`, body stroked | `look.spec.ts` adds the step words against the step body to the 4.5 to 1 check at every contrast; screenshot shows white − and + on black | fixed |
| P2 HUD chips overlap at big text on a phone | below 600 px wide, at text 2 and 3, the middle chip drops under the corner ones | `look.spec.ts` overlap check at text 2 and 3 on 360x640; measured here: Stars 18–147 x 18–74, Time 117–243 x 84–140, pause 294–342, no overlap, and clear of the stick and Jump | fixed |

The changed journey expectation in `presets.spec.ts` (text-0 to text-1) follows from I1 and is named in the commit:
the player chose text 1 after the preset, so it stays.

## Nits (never block)

- N5: at Most contrast a step that cannot go further is grey with a white sign (about 2.4 to 1). Disabled controls are
  outside the 4.5 to 1 rule, so this is a note only.
- N6: turning a preset off with no kept record (settings saved before `presetKept`) still falls back to first-visit
  values. Such settings only exist on this branch's previews, so it is fine.
- Round 1 nits N1, N2, N4 stay as notes; N3 as is, by the builder's choice.
- P1 and P2 change pictures, so they fall under the owner's look at the preview (`visual-check`), which the merge
  already waits for.
