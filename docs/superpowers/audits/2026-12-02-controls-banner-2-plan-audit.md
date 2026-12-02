- Current task: recheck of plan audit 1's findings on the controls banner spec (Framework #107)
- Last commit: 3c19ffc (the fix commit read)
- Next step: none; the plan merges on green
- Open decisions: D1 (shell budget) and D2 (three slides or four) are the owner's; they do not block the plan

# Plan audit 2 (recheck): the controls banner

**3c19ffc PASS**

This recheck reads only the fix diff `b807533..3c19ffc`, against `main` `d053a6d` and Framework #104's head `82c7de2`.
Auditor: Opus 5.5, medium, the same thread as audit 1.

| Audit 1 finding | Closed by | Checked against the code |
|---|---|---|
| 1. Important: room measured on the body | Task 5: the window's size when `root` is the body, `resize`; `fixed`/`absolute` placement; `layoutOf` tests for 1280 by 720 (room 668, shown) and 325 wide (room 130, hidden); a criterion 1 journey on the body | `openBox` (`start/page.ts:68-76`); 668 is 720 less the bar's 52, and 668 less 64 is 604, which is 120 or more |
| 2. Important: a waiting remap takes the strip's input | Criterion 7 widened; one `ignore` handed to `createCapture` and the watcher, returning before `preventDefault`; element made before `createCapture`; `capture.ts` in Files and Reaches; a Task 6 journey (click, scroll, arrow key) | `capture.ts` at `82c7de2` has the three capture-phase listeners named |
| 3. Important: Change on steps | `changes` only for a slider, with the reason; criterion 9 says so; a steps-only test | `Shell.svelte` `keydown` and `padPress` |
| 4. Important: Touch cells against criterion 9 | Splash `hintSkip: tapAnywhere`; remap `hintKeepKey: tapItAgain`; criterion 9 lists all four Touch texts; both words in the table | the splash is one tap target (`Screen.svelte`); a tap on the waiting cap calls `host.capture(null)` (`List.svelte:94` at `82c7de2`) |
| 5. Nit: `device` name | the watcher is `currentDevice` | `begin()`'s `device` stays |
| 6. Nit: test helpers | `fixture.ts` in Files and Reaches: `framed` with a keep-start option, stick push, unplug | `padHold` is exported at `82c7de2` (`fixture.ts:246`) |
| 7. Nit: `controlsBanner` word | dropped; the region uses `controls` | `messages/en.json:12` |
| 8. Nit: pause screen's Back | `flowBack` from `flow.handles('back')` | `flow/flow.ts:79` has `handles` |
| 9. Nit: "scrolls by itself" | the line is swiped or scrolled by the person and never moves by itself | |

## New in the fix diff

- Nit: four prose lines are over 120 columns (308, 382, 410, 416; 416 is 211). No check reads a spec's width; rewrap
  them when the file is next touched.

No new Important finding. Owner decisions D1 and D2 are still open and gate the build (queue row CB-1), not this plan.
