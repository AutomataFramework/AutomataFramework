- Current task: implementation review of PR #70 (Stage 1b part A, input and accessibility).
- Last commit examined: 685af8b (PR head), 2026-12-02 01:20 UTC.
- Next step: the builder fixes I1 to I3; this reviewer rechecks only the fix diff.
- Open decisions: none.

# Implementation review 1: input and accessibility (PR #70)

**685af8b FAIL: 3 important**

Reviewer: Opus 5.5, medium. `REVIEW.md` and `features.md` read from `main` (350fd90). Diff read at 685af8b against
its merge base ef3f56b (57 files, +2637 / -73). PR is mergeable (clean) with `main`.

## What ran (at 685af8b, in this container)

- `pnpm lint`: pass (302 files formatted). `pnpm typecheck`: pass (svelte-check 0 errors). `pnpm test`: 368 pass,
  0 fail. `pnpm build`: pass (shell dist 215.79 kB).
- Journeys `inputs`, `presets`, `cues`, `look`, `access`, `settings` on Chromium small phone and computer: 63 pass,
  10 skipped (touch-only steps on the computer, keys-only on the phone), 0 fail.
- GitHub CI at 685af8b: every check green, including the 6 browser shards (the WebKit iPad profile runs there only).
- Real iPad, real Mac trackpad, the owner's gamepad: assumed to pass, not tested.

## Reaches (Graphify, index at 350fd90)

`readInputs` callers: `createSession` (shell) and `readControls` (2d). `createSettings`: `begin` and
`settings.test.ts`. `defaultBindings`: `begin`, 2d `start`, `controls.test.ts`. `makeHost`: `begin`. All are in the
body's `## Reaches`, and their tests ran above. No caller missing.

## Owner check: does each setting really change what the test game shows?

Driven in Chromium (small phone, 360x640) through the real screens, measured from the page, screenshots looked at:

| Setting | Measured | Verdict |
| --- | --- | --- |
| Bigger text 0 to 3 | menu labels 17 to 25.5 px; play HUD 17, 19.55, 22.1, 25.5 px | works |
| More contrast 1, 2 | shell turns black and white with yellow focus marks | works, see P1 |
| Help with buttons | on-screen stick 104 to 156 px, Jump 80 to 120 px; Jump set to tap | works |
| Help seeing | text 2, contrast 1, read aloud and helper sounds on (journey also hears them) | works |
| Help hearing / Show sounds as words | "Star caught" shows over play, then goes (`cues.spec.ts`) | works |
| Screen title size | Accessibility title 32.3 px at text 0 and 32.4 px at text 3 | does not grow; Nit N3 |

Two things look broken at the top levels; both are on `main` as well (same pictures on 350fd90), so they are
Pre-existing, not from this PR. They are probably what the owner saw:

- **P1 (Pre-existing).** At "More contrast: Most" every step button (the "−" and "+" beside Bigger text, More contrast,
  Less motion) is black words on a black body: `color rgb(0,0,0)`, `fill rgb(0,0,0)`. The buttons show as blank
  squares. EXPECTED: the sign shows. FIX: in `screens/styles/levels.css`, give `.contrast-2 .step` a body and words
  that differ (e.g. `--button`/`--button-words`); test: a `look.spec.ts` contrast check on a step button.
- **P2 (Pre-existing).** At "Bigger text: Biggest" on a small phone the HUD chips overlap: "Stars" x 18 to 147 and
  "Time" x 117 to 243, so "Stars 0" is cut. Breaks the standing rule "No two controls overlap". FIX: let the HUD slot
  wrap or shrink at text-3; test: a `look.spec.ts` overlap check on the HUD at text 3.
- Note: words the game draws in its own picture (the "1" over the square, the "0" score line) do not follow Bigger
  text; that is the game's canvas, not the shell. Worth one line in the owner update, not a finding here.

## Findings

### I1 (Important): turning a preset off throws away the player's own earlier choices

- UNIT: `packages/shell/src/features/access/presets.ts:24`, `:33`, `:40`.
- REQUIREMENT: criterion 4, "turned off puts back only what it changed".
- REASON: `off` sets each setting to its first-visit value (or touch size 1), not to what it was before the preset.
- EVIDENCE: a player on Biggest text (3) turns Help seeing on (stays 3, as the "never smaller" rule wants) then off:
  textSize becomes 0 (run here: `before 3 on 3 off 0`). The PR's own `presets.test.ts` shows the same for buttons:
  a control at size 1.25 comes back at 1. A player who had tap on before Help with buttons loses it too.
- EXPECTED: off puts back the value from before the preset was turned on, for each setting the preset changed.
- FIX: keep what a preset replaced when it is turned on (e.g. a kept `presetBefore` map in settings) and restore from
  it on off; a value the player changed after the preset stays as they left it. Files: `access/presets.ts`,
  `access/access.ts`, `settings/settings.ts`, `presets.test.ts` (add: textSize 3 on, off, is 3; size 1.25 comes back),
  and one `presets.spec.ts` step.

### I2 (Important): a remap to right click or a scroll does not keep the page's menu and scroll away

- UNIT: `packages/core/src/features/input/read.ts:185`, `:186`, `:230`.
- REQUIREMENT: criterion 2 ("while the game takes scrolls and right clicks, the page neither scrolls … nor opens its
  menu") with criterion 3 (remapping takes mouse buttons and scrolls).
- REASON: `taken` and `takesWheel` come from the controls file's defaults, not from the player's bindings.
- EVIDENCE: a game with no mouse defaults, Jump remapped to `click:right`: the right click presses Jump, and the
  `contextmenu` event is not prevented (run here: `jump down: ["jump"] menu kept from page: false`). The same holds for
  a scroll remap: the wheel is not prevented, so the page scrolls or zooms. The other way round, a game whose default
  right click was remapped away still blocks the menu.
- EXPECTED: the page loses scroll and menu exactly when player 1's current bindings use them.
- FIX: in `listenToMouse`, read the live `bindings[0].mouse` (the shell updates that array in place) at event time
  instead of `controls.actions`. Files: `core/src/features/input/read.ts`, `mouse.test.ts` (add this case and a scroll
  remap case).

### I3 (Important): the live-state file is still on the branch at review

- UNIT: `docs/superpowers/live/claude-project-thread-fi389i.md`.
- REQUIREMENT: CLAUDE.md "Live state in a file": deleted before the review or the merge.
- EVIDENCE: present at 685af8b.
- FIX: delete it in the fix commit.

### Nits (never block)

- N1: `cue(words, { sound })` stores `sound`, but the shell never reads it (`access.ts:90` always plays the `cue`
  tone). Either drop `sound` from the API or use it; the doc comment promises it.
- N2: a mouse-only player who starts "Press a key…" cannot cancel it: the next click anywhere, even on Back, becomes the
  new binding (`remap/capture.ts`). Escape and B cancel; there is no mouse way.
- N3: screen titles (`.view h1`) do not grow with Bigger text (32.3 to 32.4 px). Pre-existing styling, but now that a
  preset sells "bigger words" it is visible.
- N4 (unverified): Safari on a Mac sends trackpad pinches as `gesturestart`/`gesturechange`, not as a wheel with
  Control, so Safari may still zoom the page and `pinch:*` may not fire there. Chromium (the owner's Dia) behaves as
  coded. Check on the Mac in the device pass.

## Patterns

Command (bindings), Event Queue (cues, drained once a frame in the shell, kept to 64 in Node), Observer (access on the
settings store and bus), Strategy table (presets) are all used as the plan says and fit. `cue` stays out of game
state, so replays still hash the same.
