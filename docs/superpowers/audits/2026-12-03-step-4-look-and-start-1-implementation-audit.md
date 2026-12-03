7f59f13 FAIL: 4 important

Task: review of AutomataFramework #136 (step 4, S4-2 "look and start"), lane 2.
Last commit: 7f59f13 examined, 2026-12-03 03:48 UTC.
Next step: the builder fixes I1 to I4 and messages this reviewer, who reads only the fix diff.
Open decisions: none for the owner. One thing for the owner to know is under "The deviation".

# Implementation audit 1: step 4, look and start, S4-2 (#136)

**7f59f13 FAIL: 4 important**

Reviewer: Fable 5.2, medium. Read from `main` (2ee104d): `REVIEW.md`, `docs/superpowers/features.md`, the spec
`docs/superpowers/specs/2026-12-03-step-4-accessibility-and-settings-design.md` (criteria 17 to 24, Boundaries, Files
S4-2, Words, Review focus, Plan S4-2). Read at 7f59f13: the body's criteria and `## Reaches`, and the whole diff apart
from the compiled words. Graphify (index at 2ee104d) gave the callers.

The code does what criteria 17 to 23 ask, and the live preview behaves. It fails on its checks and its body: CI is
red on two jobs at this head, and the body says three things that are not so. All four fixes are small.

## What ran

- At 7f59f13 in a cloud container: `pnpm lint` clean (oxlint and the format check); `pnpm typecheck` clean (315
  files, 19 Svelte files); `pnpm test` 664 pass, 0 fail; `pnpm knip` **fails** (I1).
- CI at 7f59f13 (run 47025991475): `lint` **failure** (I1); `browser 6 of 6` **failure** (I2); `browser 2`, `3`, `4`
  and `5 of 6` cancelled when 6 failed, `browser-all` skipped, `gate` failure. Green: `typecheck`, `test`,
  `budgets`, `build`, `rules`, `plan`, `preview`, `commit-authors`, `private-names`, `browser 1 of 6`.
- Because four browser pieces were cancelled, the tablet (WebKit) journeys and `moves.spec.ts` on `phone-webkit`
  (criterion 23) have no result at this head: not tested here, and not assumed to pass. The reviewer has no WebKit.
- The new journeys were not run by the reviewer in the container; CI is the record for them (I2).
- The live preview (`pr-136-automata-framework-preview`, built from 7f59f13), driven by script in Chromium at 360
  by 640 (touch), 810 by 1080 (touch) and 1280 by 720 (keyboard alone: Tab to each button, Enter). Looks 0.5 s and
  3.5 s apart on the splash, the letters and play. 57 pictures and three logs are in the project files under
  `audits/step-4-look-and-start-screens-7f59f13/`. Real iPad, Android and gamepad: assumed to pass, not tested.

## Criteria

| # | Verdict | Evidence |
|---|---|---|
| 17 | Met in code; its journeys are I2 | `flow/timed.ts`, `navigate.ts` `send` holds `skip` while `canSkip` is false; `Screen.svelte` hides the skip words; `hints.ts` gives no hint. `timed.test.ts`, `flow.test.ts`, `hints.test.ts` pass. The preview cannot show it (I3) |
| 18 | Met in code and on the preview; its journey failed in CI (I2) | Preview, computer: left alone the splash moved on at 2.6 s, "New game" had the focus, Enter reached play. Phone and tablet: nothing focused, no ring |
| 19 | Met | Preview: `--player-1` and `--player-2` are #2f5bff, #c2410c (Normal); #0072b2, #e69f00 (red, green); #d55e00, #007c7a (blue); `--focus` #c2185b under blue, at once and after a reload. Marks and bars: `palettes.spec.ts` on a two-player stand-in |
| 20 | Met | `palettes.test.ts`: 12 palette and level cases, the blocks read from `levels.css`, Machado matrices in the test |
| 21 | Met | Preview at three sizes: four radios, two swatches each (15 px, 20 px on the computer), one checked, kept across a reload |
| 22 | Met; one gap is N1 | Preview: no font file asked for before the switch; two files (400, 700) after; buttons, titles and the HUD in OpenDyslexic; kept across a reload. No button under 44 px, none cut off, no sideways scroll, in English at Normal and Spanish at Bigger |
| 23 | Code met; WebKit not run at this head | `easeOf` and `moves.test.ts`; `phone-webkit` matches `{look,moves}`. The piece that runs it was cancelled |
| 24 | **Not met** | Lint job red (I1); a journey red (I2). Keyboard alone reached every new part with a ring; Spanish follows |

## Reaches

Graphify callers at 2ee104d, checked against the head by search: `placeOf` is called by `openControlsBanner`
(`controls-banner/controls-banner.ts`) and `hints.test.ts`; `createNavigator`, `createAccess`, `makeHost` and
`lookOf` by `begin()` (`start/start.ts`); `easeOf` only inside `theme/moves.ts` and its test. The body's list
misses several (I4). The tests the body lists exist and ran in `pnpm test`.

## The deviation

The spec's Files table already puts the font in the test game (`package.json`, `src/main.ts`), so that part is no
deviation. What differs from Boundaries ("new journeys that need a palette screen make their own copy") is that the
shared test game gains a Colours screen and the letters switch. Judged acceptable: it is named in the body, the
shared game keeps its quick splash and its Controls order, every other journey still passed in the builder's run,
and it follows the owner's rule that a preview shows the work. Its one cost is N4. Two limits the owner should know: the preview cannot show the timed splash, and its one-player HUD has no
player mark or bar, so a palette shows there only on the Colours swatches and the focus ring. Both wait for the
example (S4-3).

## Findings

### I1

UNIT: `knip.json`, `packages/shell/src/features/flow/timed.ts`.
TAG: Important.
REQUIREMENT: criterion 24 ("Lint ... pass"); loop step 5; "Report honestly" (the body lists lint as passed).
REASON: the CI `lint` job runs `pnpm knip` after `pnpm lint`, and knip fails on two things this change adds.
EVIDENCE: job 143978972273 and `pnpm knip` at 7f59f13 in the container, exit 1: "Unused devDependencies (1)
@fontsource/opendyslexic packages/shell/package.json:54:6" and "Unused exports (1) pageClock
packages/shell/src/features/flow/timed.ts:6:14".
EXPECTED: `pnpm knip` exits 0 and the `lint` job is green.
FIX: add `@fontsource/opendyslexic` to the `ignoreDependencies` of `packages/*` in `knip.json`, beside
`@fontsource-variable/*` (the fixtures that import it are ignored the same way); take `export` off `pageClock`.
Only those two files.

### I2

UNIT: `packages/shell/tests/journeys/splash.spec.ts` (`holdClock`).
TAG: Important.
REQUIREMENT: criterion 18's check; "a flaky test is fixed or deleted, never retried"; Settings, retries: none.
REASON: `holdClock` reads the page's time, then asks Playwright to pause at that time plus 1 ms. The page's clock
keeps running between the two calls, so whenever more than 1 ms passes the pause lands in the past and throws. All
five tests in the file use it, so any of them can fail this way; the builder's local pass was the fast case.
EVIDENCE: job 143978972397 (`browser 6 of 6`), `[computer] splash.spec.ts:113 18: the splash moves on by itself; on
a device with keys Enter then starts the game at once`: "Error: clock.pauseAt: Error: Cannot fast-forward to the
past". 1 failed, 51 passed.
EXPECTED: the hold cannot land in the past, and all six browser pieces finish green, WebKit included.
FIX: in `splash.spec.ts` only, hold the clock in a way that does not race: for example pause to a time safely
ahead of the page's and count the waits from there, or pause before the page opens and run the clock through the
loading. Record the flake in its own file under `docs/superpowers/flaky/` as the rules ask. No rerun of the job to
get green.

### I3

UNIT: the pull request body.
TAG: Important.
REQUIREMENT: "Report honestly"; the owner plays every preview from the "Try it" line.
REASON: three statements in the body are not so.
EVIDENCE:
1. "On a fresh load, the splash can be skipped only after 2 s, and moves on by itself at 4 s." The test game's
   `flow.json` has `after: 2800` and no `skipAfter`. On the preview at all three sizes the splash showed "Tap or
   press any key to skip" at 0.5 s, a tap or Space at 0.57 s skipped it, and left alone it moved on at 2.6 s.
2. "start a game and look at the HUD." The test game's HUD has no player mark and no player bar (preview, play:
   chips "Stars 0", "Time 6" then "Time 3", no `.mark`), so no palette shows there.
3. "`palettes.test.ts` checks each palette's player colours ... keep 3 to 1 against the card at every contrast
   level." The file has no such check (it measures words, the focus ring on the page, and the two players apart),
   and criterion 20 does not ask for one.
EXPECTED: the body says what the preview shows and what the tests check.
FIX: edit the body only: say the timed splash and the player colours on the HUD are proved by `splash.spec.ts` and
`palettes.spec.ts` and are not in the preview; point "Try it" at the Colours swatches and the focus ring; drop the
3 to 1 sentence; under Checked, name `pnpm knip`. Check the body's last line after the edit.

### I4

UNIT: the pull request body, `## Reaches`.
TAG: Important.
REQUIREMENT: `REVIEW.md` Order 2: every changed exported symbol's callers are listed; a caller left out is
Important.
REASON: the list names `levelStyle`, `lookOf` and `cssVars` but not the callers of the other exported symbols whose
shape changed.
EVIDENCE: `placeOf` gained a required `canSkip` (caller `openControlsBanner`, `controls-banner.ts` line 53);
`hintsFor`'s splash place gained `skippable` (caller `ControlsBanner.svelte` line 121); `presetChanges`' input
gained `readable` (caller `access/access.ts` line 117); `createAccess`, `makeHost` and `createNavigator` each
gained required parts (caller `begin()`, `start/start.ts`); `Mark.svelte` gained a required `player` (caller
`Hud.svelte`); the new `hasFontFace` is called from `begin()`.
EXPECTED: each of those callers is in `## Reaches`.
FIX: the body only. No code changes: each caller was updated in the diff and typecheck is clean.

### N1

UNIT: `packages/shell/tests/journeys/letters.spec.ts`. TAG: Nit. REQUIREMENT: criterion 22 names captions and the
strip. REASON: the journey reads the font on a button, a title and a HUD chip only; the strip takes the font by
its own inline style (`ControlsBanner.svelte` line 100), a second way that no check covers. EXPECTED: one line
that reads the strip's font with the switch on. FIX: when the file is next touched.

### N2

UNIT: `packages/shell/src/features/navigate/navigate.ts` (`clock?`). TAG: Nit. REQUIREMENT: "Build nothing ahead
of its user"; plan S4-2.3 and S4-2.4 (navigator unit tests with a clock handed in). REASON: the option exists for a
test that was not written; `timed.test.ts` tests `createTimedScreen` and `takesFocus` instead, which covers the
logic. Nothing passes `clock`. EXPECTED: the navigator test of the plan, or no option. FIX: when next touched.

### N3

UNIT: `packages/shell/src/features/screens/List.svelte` (the `palettes` rows). TAG: Nit. REQUIREMENT: plain,
easy screens. REASON: on the small phone with the letters on, each name wraps early and leaves about a third of
the row empty ("Me / cuesta ver / el rojo" at Bigger text); nothing is cut off and nothing overlaps. EVIDENCE:
`small-phone-13-es-biggest-colours.png`, `small-phone-7-colours-blue.png`. FIX: let the name use the row's width,
when next touched.

### N4

UNIT: `packages/shell/tests/journeys/access.spec.ts` ("criterion 2: every button on every screen ..."). TAG: Nit.
REQUIREMENT: the feature map row "Every button is big enough, named, labelled and shows its focus". REASON: the
shared test game now has a fifteenth screen, Colours, and the journey still walks its fixed list of 14, so "every
screen" leaves the new one out. The reviewer measured it on the preview instead (no button under 44 px, a ring on
each by keyboard). EXPECTED: Colours is in the journey's list. FIX: when the file is next touched; it changes an
existing check, so name it in that body.

### P1

UNIT: the shell's notice. TAG: Pre-existing. REASON: on a device with no graphics card the notice "This device has
no graphics card ..." sits over the top of the card and hides a screen's title until it is closed. EVIDENCE:
`computer-3-accessibility-letters-off.png` (the title "Accessibility" is under it). Not from this diff. FIX: queue.

## For the owner's eye (not findings)

- OpenDyslexic is wide, so rows that fitted on one line now take two or three; that is the font, measured as not
  cut off and not overlapping at any size tried.
- Help seeing's line is now three lines long on the computer with the added words.

## Recheck

After the fixes the builder messages this reviewer with the new head. The recheck reads the fix diff only (I1's
two files, I2's one file and the flake record, the body for I3 and I4) and the CI result of all six browser pieces.
