30b133e PASS

Task: review of AutomataFramework #129 (CB-1, the controls banner), lane 2.
Last commit: 30b133e examined (code commit cc0d16b), 2026-12-03 00:44 UTC.
Next step: none for the reviewer; the builder posts the verdict and queues the merge.
Open decisions: none.

# Implementation audit 1: the controls banner, CB-1 (#129)

**30b133e PASS**

Reviewer: Fable 5.2, medium. Read from `main` (066c22a): `REVIEW.md`, `docs/superpowers/features.md`, the spec
`docs/superpowers/specs/2026-12-02-controls-banner-design.md` (criteria 1 to 16). Read at 30b133e: the body's
criteria and `## Reaches`, and the whole diff apart from the compiled words. 30b133e only drops the live-state file
after cc0d16b.

## What ran

- At 30b133e in a cloud container: `pnpm lint` clean; `pnpm typecheck` clean (307 files, 19 Svelte files);
  `pnpm test` 637 pass, 0 fail.
- `scripts/check-line-budgets.ts`: shell/input 417 of 500, shell/screens 2092 of 2150, shell/start 769 of 850; every
  other part unchanged and under its budget. No budget number is changed by the diff.
- `controls-banner.spec.ts` on computer and small phone: 23 passed, 11 skipped by design (computer-only journeys).
  The first launch failed to start (no `AUTOMATA_CHROMIUM`), which is not a result; the run above is the second.
- `top-bar`, `inputs`, `menus`, `settings`, `access` on computer and small phone: 70 passed, 16 skipped.
- CI at 30b133e: lint, typecheck, test, budgets, build, rules, plan, preview, commit-authors, private-names, browser
  1 to 6 of 6, browser-all and gate all green. The tablet (WebKit) journeys ran there only.
- The reviewer's own drive of a local copy with `controlsBanner` and `topBar` in its page file, by script, Chromium,
  at 360 by 640 (touch), 810 by 1080 (touch) and 1280 by 720: play at 0.5 s and 3.5 s, the pause screen, each slide.
- The live preview (`pr-129-automata-framework-preview`, built from 30b133e) at the same three sizes, menu and play
  at 0.5 s and 3.5 s.
- Not run: WebKit here (none in this container); a real iPad, Mac trackpad or gamepad.

## Reaches, checked with Graphify (index 44dce83, older than `main`) and by search at 30b133e

- `createTouchState`, `createCapture`, `createNavigator`: one caller each, `start.ts` `begin`. Listed.
- `ControlRow.padInput`: made only in `start/host.ts`; read by `hints.ts`. Listed.
- `usingPad`, `usingMouse`: read by `screens/List.svelte` through the host. Listed.
- `framed` (moved to `tests/lib/fixture.ts`): `top-bar.spec.ts` and `controls-banner.spec.ts`. Named under
  "Changed tests".
- `pageSchema`: every game's page file. Listed.
- No caller left out. The 17 new journeys each have a row in `features.md`.

## Criteria

1 to 16 hold. Measured in the reviewer's drive:

- Strip height 96 px at 360 wide, 64 px at 810 and 1280 wide; its top (544, 1016, 656) is at or below the canvas's
  bottom (399, 762, 656). The same numbers at 0.5 s and 3.5 s and on the pause screen: the game did not resize.
- It opened on Touch on both touch profiles and on Keyboard and mouse on the computer.
- A click, a tap and Space on a focused strip button moved the slide and left the device as it was; Space on a
  focused strip button did not reach the game (Jump stayed 0).
- Key, click, key in quick turn settled on Keyboard and mouse with the scroller lined up (2352 of 1176 wide).
- A resize from 1280 to 1000 to 700 and back kept the Gamepad slide and went 64, 96, 64 px.
- A real finger drag on the slides (touch events) moved one slide and left the device on touch.
- Tab reaches Previous, then Next, each with the 3 px yellow ring.
- Spanish on the small phone: the Keyboard and mouse line is 671 px in 256 px, scrolls and shows the fade.
- The preview shows no strip, as the spec says (its test game has no page file), and the body now says so. There the
  Time chip went 6 to 3 and the tick 35 to 218 between the two looks, on all three sizes, with no page error.

## Findings

No Important finding.

### 1. Going between keys and mouse pulls the strip back from a slide the player chose

UNIT: `packages/shell/src/features/controls-banner/ControlsBanner.svelte` (`device.listen`). TAG: Nit.
REQUIREMENT: decision D2 (three slides, so a key-and-click game does not flip the strip on every click).
REASON: the strip goes to the device's slide on every change of the store, and keys to mouse is a change, though
both are the same slide.
EVIDENCE: at 1280 by 720, Previous (now on Gamepad), a key: stays on Gamepad. Then a click on the game: back on
Keyboard and mouse. A player reading the Gamepad slide who walks with keys and clicks to act loses it at each
change between the two.
EXPECTED: the strip moves only when the device's slide changes.
FIX: `ControlsBanner.svelte` only: go only when `slideOf(now)` differs from the slide of the device before. A
journey step: Previous, a key, a click, and the slide is still Gamepad.

### 2. The scroller is a Tab stop with no name

UNIT: `ControlsBanner.svelte` (`.slides`). TAG: Nit.
REQUIREMENT: criterion 14 (keyboard alone, a screen reader).
REASON: Chromium lets the keyboard focus a scrolling part, so Tab goes Previous, the scroller, Next. The scroller
has no role or name; a screen reader hears nothing useful there. The focus shows (a thin white ring), and the
arrows work there.
EVIDENCE: Tab order read at 1280 by 720: `BUTTON Previous`, `DIV.slides` (no label), `BUTTON Next`.
EXPECTED: no stop there (`tabindex="-1"`), or a named one.
FIX: `ControlsBanner.svelte` only.

### 3. After a tap, the pressed arrow keeps its hover colour on a phone

UNIT: `ControlsBanner.svelte` (`.turn:hover`). TAG: Nit.
REASON: a touch browser keeps `:hover` on the last thing tapped, so Next stays lit after a tap.
EVIDENCE: the reviewer's small phone picture after a tap on Next: a lighter square behind the arrow.
EXPECTED: the hover colour only where there is a pointer that hovers.
FIX: `ControlsBanner.svelte` only: put the rule under `@media (hover: hover)`.

### 4. Journeys that claim more than they assert

UNIT: `packages/shell/tests/journeys/controls-banner.spec.ts`. TAG: Nit.
REQUIREMENT: criterion 16 (a journey for each criterion on the device matrix).
REASON and EVIDENCE: journey 14 is named "Tab reaches Previous and Next" and asserts only Previous. Criterion 13's
long Spanish journey says "on the small phone" in the spec and runs on the computer profile made 320 px wide.
Criterion 7's "leaves no focus" is asserted after a click, not after a tap. Each of the three held when the
reviewer checked it by hand.
EXPECTED: journey 14 also asserts Next; the tap case asserts no focus.
FIX: the spec file only, when next touched.

### 5. Under "Click to try", a game that opens on a splash shows the menu's hints

UNIT: `packages/shell/src/features/controls-banner/hints.ts` (`placeOf`, view `none`). TAG: Nit.
REQUIREMENT: criterion 9 ("it shows what the first screen will"). The spec's own plan says menu here, so the build
follows the plan; the two lines of the spec disagree.
EVIDENCE: journey "9: on the splash, Skip…" expects "Move ↑ ↓ Choose Enter" before the press, then the splash's
"Skip Any key" after it.
EXPECTED: one of the two, said in the spec. FIX: none asked for now; a note for the next spec change.

## Notes, not findings

- The top bar's buttons, the on-screen stick and Jump, and the strip do not overlap at any of the three sizes in the
  reviewer's pictures.
- `state.ts` still shows the on-screen controls after a tap on the strip and hides them after a key on it (its two
  window listeners do not take the `ignore`). Harmless today.
- The pad that goes away is tracked by its place in the list of connected pads; with two pads and one unplugged the
  idle-to-busy memory can shift by one for a frame. No effect seen.
- The reviewer's pictures and scripts were scratch work and are not kept.
