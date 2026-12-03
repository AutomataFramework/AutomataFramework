# Step 4 controls (S4-1), implementation audit 1

- Current task: review of pull request #137 at `b7a9a9e`, lane 2, criteria 1 to 16 and 24.
- Last commit: none before this file; the review commits only this file.
- Next step: the builder fixes the five Important findings; this reviewer rechecks only the fix diff.
- Open decisions: none of the reviewer's. One for the coordinator: the `capture.ts` move (Nit N3).

**b7a9a9e FAIL: 5 important**

Written 2026-12-03 04:14 UTC. Reviewer: Fable 5.2, medium. Brief:
`docs/superpowers/specs/2026-12-03-step-4-accessibility-and-settings-design.md`, criteria 1 to 16 and 24, the
pull request's Rulings and "Journey steps changed", `REVIEW.md` and the feature map read from `main` (`2ee104d`).

## What ran

- Unit tests: `bun test` in the repo at `473601a`: 675 pass, 0 fail. `b7a9a9e` changes one journey step only
  (`settings.spec.ts`), no file under `src/`, so the result stands.
- Line budgets at `473601a`: pass (controls 659/700, input 514/600, screens 788/850, pieces 1181/1200, start
  835/850, base 721/800, page 535/550).
- CI at `b7a9a9e`, read 04:09 UTC: lint, typecheck, test, build, budgets, plan, rules, commit-authors,
  private-names, preview and browser 1, 2, 3, 4 and 6 succeeded; browser 5 of 6 was still running. Not green yet.
- Authors: every commit on the branch is McThayDT's.
- Graphify (graph at `2ee104d`, the base): callers of `moved`, `createPadReader`, `setInputs`, `watchDevice`,
  `padName` and `createTouchState`, and the neighbours of `controls.ts`, `remap.ts` and `settings.ts`, are all in
  `## Reaches`. `controls-banner/hints.ts` reads `padName` and is covered only by the controls-banner journey
  line; see I5.
- A reviewer's walk in Chromium on a local build of the same commit with layouts added (the live preview is the
  plain test game and has no layout picker): small phone 360x640, tablet 810x1080 with touch, computer 1280x720,
  in English and in Spanish at the biggest text. 18 walk tests ran. The walk files were deleted, not committed.
- The live preview (https://pr-137-automata-framework-preview.ruken-beta.workers.dev, built from `473601a`) at
  the three sizes, in English and Spanish at normal text. Spanish at the biggest text was shot on the local
  build only.
- Pictures and logs are in the project files folder `audits-step-4-controls-1/` (for viewing, not kept here).

Not tested: WebKit is not installed in the cloud container, so the tablet ran in Chromium. iPad Safari, the
Android Back gesture on a real device and a real gamepad are **assumed to pass, not tested**.

## Looks apart

| Where | First look | Second look | Result |
| --- | --- | --- | --- |
| Local, small phone | 0.5 s: Time 6, tick 41, buttons at 1 | 3.5 s: Time 3, tick 226, buttons at 0.3 | changes |
| Local, tablet | 0.5 s: Time 6, tick 38, buttons at 1 | 3.5 s: Time 3, tick 222, buttons at 0.3 | changes |
| Local, computer | 0.5 s: Time 6, tick 36 | 3.5 s: Time 3, tick 218 | changes |
| Live preview, all three sizes, English and Spanish | Time 6 | read every 0.7 s: 5, 4, 4, 3, 2, 2, 1, "Out of time" | changes |

Stars read 0 at both looks everywhere (no star was picked up in the walk). Pictures: `<size>-play-0.5s.png`,
`<size>-play-3.5s.png`, `live-tablet-en-first.png`, `live-tablet-en-3s-later.png` and their Spanish pair.

Measured on Controls, the picker and the editor (English and Spanish biggest, three sizes): no part past the
edge, no words cut off, no button under 44 px, page never wider than the screen. The only overlaps the measure
reported were list rows scrolling under the fixed Back button, which is how the list is meant to scroll.

## Findings

### I1

- UNIT: `packages/shell/src/features/controls-screen/layouts.ts`, `Layouts.svelte`
- TAG: Important
- REQUIREMENT: criterion 8, "a preview (one row per action: its key caps and its name; pad names after a pad was
  used; no caps on a device with neither)".
- REASON: the picker's preview never shows pad names, even after a pad was used.
- EVIDENCE: walk "picker after a pad": on the computer the preview still reads "Move ← → ↑ ↓ / Jump Space"
  while the rows below it already show "Pad 1"; on the phone it reads "Move / Jump". `LayoutRow.preview` holds
  only `keys` and `tap`. Picture `computer-picker-after-a-pad.png`.
- EXPECTED: once a pad was used, each preview row shows the layout's pad name for that action.
- FIX: add the pad names to the preview rows and draw them when a pad is in use. Files: `layouts.ts`,
  `Layouts.svelte`, `host/host.ts`, `start/host.ts`, their tests and the picker journey.

### I2

- UNIT: `controls-screen/ControlRows.svelte`, `Layouts.svelte`
- TAG: Important
- REQUIREMENT: criterion 9, "the status line says so"; criterion 4 (the line is how a change is announced);
  `REVIEW.md`, the focus is always visible.
- REASON: on a page with touch only, "Use this layout" says nothing, and with keys the focus is lost.
- EVIDENCE: phone and tablet after "Use this layout": `.controls-status` count 0, every `aria-live` part empty,
  the button reads "In use" (the line lives inside `{#if showRows}`). Computer by keys: after Enter on "Use this
  layout" `document.activeElement` is `BODY`, because the button turns `disabled`; one arrow key brings it back
  to "Previous layout". Picture `small-phone-phone-after-use-this-layout.png`.
- EXPECTED: the line is on the page and speaks wherever the picker or the tap switch shows; after "Use this
  layout" the focus is on a part the player can see.
- FIX: draw the status line outside the rows' `if`; keep the focus (for example `aria-disabled` in place of
  `disabled`, or move the focus to Previous). Files: `ControlRows.svelte`, `Layouts.svelte`, their tests and the
  settings journey.

### I3

- UNIT: `packages/shell/src/features/remap/remap.ts` (`bindKey`, `bindReport`), `controls-screen/capture.ts`
- TAG: Important
- REQUIREMENT: criterion 1 (an action keeps up to three keys; a bind changes one place) and criterion 4 (the line
  says what happened).
- REASON: pressing, for one place, a key the same action already has in another place drops a key, and the line
  says nothing changed.
- EVIDENCE: walk on the computer: Jump has Space and J; press Jump's first key, then J. The row is left with J
  only, and the line reads "Left as it was." Picture `computer-key-pressed-twice.png`.
- EXPECTED: nothing changes and the line says so, or the two places swap and the line says so.
- FIX: treat a key the action already holds as no change (or a swap) in `bindKey`, with the matching report.
  Files: `remap.ts`, `capture.ts`, `tests/features/remap/remap.test.ts`.

### I4

- UNIT: `packages/shell/src/features/page/back.ts`
- TAG: Important
- REQUIREMENT: criterion 16, "It never needs two presses for one step" and "the page holds one history entry per
  step above the first screen".
- REASON: after a reload on a deeper screen the browser keeps the old entries and the shell starts at the menu
  without settling them, so Back from the menu needs three presses.
- EVIDENCE: walk, all three sizes: open Controls, reload, then Back three times gives "menu" (nothing happens,
  history length 4 on the touch sizes and 8 on the computer), "splash" (the page starts over), "left the page".
- EXPECTED: after a reload, one Back on the first screen leaves the page.
- FIX: on start, read `history.state` and settle the entries left from before the reload. Files: `page/back.ts`,
  `back.test.ts`, the Back journey.

### I5

- UNIT: `packages/shell/src/features/controls-banner/hints.ts` (`padInput`)
- TAG: Important
- REQUIREMENT: the drunk-grandma rule (plain words, no jargon); criterion 6 makes a stick push a thing a player
  can bind.
- REASON: after a stick push is bound, the controls strip's pad slide shows the raw id.
- EVIDENCE: the bind itself works (walk: line "Jump is now on Left stick up.", row "Left stick up"). The strip
  takes `row.padInput` (`start/host.ts:112`) through `padInput`, which has no picture for a stick push and falls
  to `padName(input)`; `padName('axis:1:-')` returns `axis:1:-` (run with `bun -e`). Read from the code and that
  one call, not seen on a screen.
- EXPECTED: the strip says "Left stick up", the words the row already has.
- FIX: use the row's own words for an input with no picture. Files: `controls-banner/hints.ts` and its test.

### Nits

- N1, `touch-controls/TouchControls.svelte`: the fade's clock restarts only on a touch going down, so a thumb
  held on the stick for more than 2 s has the buttons fade under it. Read from the code; the walk could not hold
  long enough to show it (the test game ends at 7 s). Criterion 12's letter ("after the last touch") is met.
  Also the fade ignores a mouse or pen on `?touch`.
- N2, `page/back.ts`: the browser's Forward after a Back acts as one more Back (Controls, Back gives Settings,
  Forward gives the menu).
- N3, `controls-screen/capture.ts`: the file moved from `remap/` (input part) to the controls part. The spec's
  Files table has it at `remap/capture.ts` and says a part over budget is "a new card naming the part, never a
  quiet move of lines"; without the move, input would be 657/600. It is named in Reaches, not in Rulings, and the
  owner's 700 card covered controls. For the coordinator to settle with the owner, not for the builder.
- N4, the Back journey skips on both touch profiles, so the phone gesture and WebKit are never walked by a test.
  The reviewer's walk on phone and tablet (Chromium) passed: Back from Controls gives Settings, then the menu; in
  play it gives pause, play, pause.
- N5, `core/src/features/input/controls.ts`: a layout's keys are not checked for one key on two actions, more
  than three keys, or a mouse name; the core test's own layout has ArrowUp on both Move and Jump.
- N6, `useLayout` gives every player the file's own bindings for players 2 and up.
- N7, a flow with no `pause` or `back` step would swallow Back.
- N8, the Ruling "Rows hide where the page has no keys and no pad; the tap switch stays" differs from criterion
  7's "draws nothing"; it is disclosed and reads better, noted only.

### Pre-existing

- P1, the layout editor on the small phone in Spanish at the biggest text: the picked stick's size label is cut
  at the left edge ("overse · Normal"). English fits. The label's code is not in this diff. Picture
  `small-phone-es-biggest-editor.png`.

## Criteria

| Criterion | Result |
| --- | --- |
| 1 three keys | FAIL (I3) |
| 2 never empty, never shared (500-run test at `remap.test.ts:320`) | pass |
| 3 row reset | pass |
| 4 status line | FAIL (I2, I3) |
| 5 reserved keys | pass |
| 6 firm stick push | pass (strip words: I5) |
| 7 device sections | pass (Ruling N8) |
| 8 layout picker | FAIL (I1) |
| 9 using a layout | FAIL (I2) |
| 10 Easier, 11 `takePress` | pass |
| 12 fade | pass (N1) |
| 13 strength slider, 14 tap per button, 15 layout editor | pass |
| 16 Back is Back | FAIL (I4) |
| 24 quality bar | FAIL until the above are fixed and CI is green |
