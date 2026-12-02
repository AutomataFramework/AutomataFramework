# Implementation audit 2 of #126, "Bring in a save" on the menu (L2-p1): a962d61 PASS

- Current task: the recheck of the fixes to audit 1 (`leftover-nits-l2p1`, 67b79ed FAIL: 2 important), at a962d61.
- Last commit: a962d61 (the pull request's head). This file is the only thing this session commits.
- Next step: none for the reviewer; the builder merges on green.
- Open decisions: none.

**a962d61 PASS** (0 important, 1 nit). Reviewer: Fable 5.2, medium, the same reviewer as audit 1. 2026-12-02T22:52Z.

## What was read

Only the fix: `git diff 67b79ed a962d61`, less the audit file the builder carried over (a122565): `features.md` (+1),
`packages/shell/src/features/navigate/navigate.ts` (+11), `packages/shell/tests/journeys/access.spec.ts` (+6 -5). And
the pull request's body, which gained criterion 6 and the readers audit 1 named.

## What ran

- At a962d61 here (Node 22.23.5, the container's Chromium), one worker: `access`, `files`, `cues`, `menus`,
  `episodes` and `old-save` journeys on the small-phone and computer profiles: 47 passed, 3 skipped.
  `tests/feature-map.test.ts`: 2 pass.
- CI at a962d61, read after it ended: every job passed, `gate`, `browser-all` and browser 1 to 6 of 6 (tablet on
  WebKit) included.
- The preview at a962d61 (its script is `index-urZWkYwS.js`; at 7c6cea0 it was `index-D4xkSSPC.js`), walked at 1280
  by 720 and 360 by 640. Pictures and the log: project files, `audits/bring-in-a-save-screens-a962d61/`.

## The fixes

| Finding | Verdict | Evidence |
| --- | --- | --- |
| I1 no row in the feature map | fixed | One row under "Playing through the shell" names `access.spec.ts` and "on a device with no save yet, the menu brings in a save from a file, and Continue plays it", the test's name at a962d61 letter for letter; the map's test passes |
| I2 by keys the focus is lost once the save is in | fixed | See below |
| N1 readers left out of Reaches | fixed | The body names `words.test.ts`, `tests/no-content.test.ts`, tools `built-game.ts` and `navigate.ts` |
| N2 the journey clicks where a person taps | fixed | The journey uses `choose` for "Bring in a save" and Continue |

I2 on the preview, each read 0.5 s after "Your save is here now." and, by keys, again 3 s later:

| Way | Before | After the save is in | Then |
| --- | --- | --- | --- |
| Keys alone | focus and ring on "Bring in a save" | focus and ring (`rgb(47, 91, 255)`) on Continue, both times | Enter opens the saves, Enter on Save 1 plays; the loaded hash is the saved one |
| Keys, a broken file | focus on "Bring in a save" | the button stays and keeps the focus and ring | |
| A pad alone | d-pad down: New game, Settings, Bring in a save | focus and ring on Continue | A opens the saves |
| A mouse | | no part has the focus, no ring | as before the fix |
| A finger (phone) | | no part has the focus, no ring | as before the fix |

So the focus moves only for keys and a pad, as "a focus outline shows only for keyboard focus" asks. The journey
proves it on the computer profile (`button:focus-visible` is named Continue); the builder reports it failed before
the fix, and audit 1 measured that failure on the old preview.

The code: the navigator hears the session's `hasSave` store and, on the next frame, gives the screen's first part
the focus only when keys or a pad were last used, no game is playing, no new screen is already waiting for its focus
and the focus is on the page itself. A save made on pause changes `hasSave` while the game still counts as playing,
so nothing moves then. No other shown part depends on `hasSave`.

## Findings

- **N1.** UNIT: the body, `## Checks`. TAG: Nit. REASON: it still says "`pnpm test` (592 pass)"; the fix commit says
  600. FIX: the number, when the body is next edited.
