6989723 PASS

# Step 8 slice-end fixes: implementation audit 1 (Framework #218)

- Current task: review of #218 at `6989723` (lane 2, one reviewer, Fable 5.2, medium).
- Last commit examined: `6989723b95946ca5393f5898c255ccd8adfabfd8` (2026-12-16T00:01Z).
- Next step: the builder cherry-picks this file; nothing blocks the merge.
- Open decisions: none.

Read from `main`: `REVIEW.md`. Read from the pull request: its body (criteria 1 to 4, `## Reaches`) and the diff
`origin/main...6989723` (four commits: `14ba852`, `1ad21f1`, `831b8d8`, `6989723`, all authored by McThayDT, no
attribution lines).

## Verdict

0 Important, 4 Nits, 1 Pre-existing. An early look at `14ba852` found one Important (I-1 below); `1ad21f1` fixes it
and it was rechecked here at `6989723`.

## What ran (cloud container, Chromium, the shell built from `6989723`)

- The new sign case against `main`'s `replay.css` (the red check): 4 of 4 failed, as the body says (left edge -56.8
  on the 360 phone; the sign's right edge 556.8 over the button at 458.4 in the 640x212 box).
- `replay.spec.ts` + `save-replay.spec.ts`, small-phone and computer: 52 passed, 20 skipped by profile.
- `controls-banner.spec.ts` + `debug-window.spec.ts`, small-phone and computer: 48 passed, 22 skipped by profile.
- My own measure of the sign at `14ba852` (not committed): 320x568, 360x640, 599x400, 600x400, 640x212, 640x360,
  768x1024; English and Spanish; Normal and Bigger 2; with and without dyslexia letters; picture and video signs.
  In every case the sign's box is inside the game, no word is broken mid-word (each word's line boxes counted), and
  it meets neither save button nor the cross.
- The same measure at `6989723` with dyslexia letters at Bigger 2 (the case of I-1): see I-1.
- Not rerun here: the builder's red checks for the strip and the debug window (each commit's `Checked:` line names
  the failing numbers: 605 and 690 > 588; Speed stayed 100%).

## Criteria

1. The sign (360x640 and 640x212, Spanish, Bigger 2, both letters): PASS. Measured boxes at `6989723`, dyslexia
   letters: 640x212 es sign 193,15 to 447,166, bar 8,106 to 632,208, all four lines drawn over the bar (picture
   looked at), and a press at the overlap lands on the bar's own button, not the sign; 360x640 es sign 15,132 to
   345,251, bar from 346.
2. The strip's replay hints at 640x360 (en, es, text 0 and 2): PASS. New case passes; picture looked at in Spanish
   at text 2: three hints on the first row, "Cerrar Esc" whole on the second, Next clear.
3. A finger on the debug window: PASS. New small-phone case passes (one tap sets Speed near 25%, one tap on Normal
   puts it back).
4. The rest of the four journey files, lint, typecheck, budgets: PASS (runs above; CI below).

## Reaches

- `openDebug` (`packages/shell/src/features/debug/debug.ts`): Graphify (index at `e97413a`) lists one caller,
  `wireDebug` in `features/debug/wire.ts`; its signature is unchanged, and the body names the file. No exported
  symbol changed elsewhere (`replay.css` and a class on one Svelte element). PASS.
- The tests the body lists ran, here and in CI.

## Feature map

Tests were only added; no journey lost its test.

## Findings

### I-1 (fixed in `1ad21f1`, rechecked at `6989723`)

UNIT: `packages/shell/src/features/screens/styles/replay.css`, `.film-saved`. TAG: Important (at `14ba852`).
REQUIREMENT: `REVIEW.md` lesson on shell screens (212 px box, Bigger 2, dyslexia letters, a cut word).
REASON: with dyslexia letters at Bigger 2 in the 640x212 box the wrapped sign ran under the replay bar.
EVIDENCE: at `14ba852` sign 193,15 to 447,166 (es) and to 447,135 (en), bar from y=106 drawn over it; "este" half
hidden, "dispositivo" gone. EXPECTED: every word shows. FIX: taken, the sign stacks over the bar with no pointer
events for its two seconds, and the case gained a dyslexia-letters row. Recheck: PASS (criterion 1).

### N-1 Nit

UNIT: `save-replay.spec.ts`, the `over` check. REASON: it compares two computed `z-index` numbers, which says the
sign is drawn over the bar only while both sit in one stacking context; a later wrapper with its own context would
leave it green and the words hidden. EXPECTED: read what is drawn (for example the sign's pixels in a shot), or say
the limit in the comment. FIX: `save-replay.spec.ts` only, when next touched.

### N-2 Nit

UNIT: `replay.css`, the wide-stage `max-width`. REASON: it keeps three buttons' room on both sides though the left
holds only the game's chip, so at 600 px the sign is three or four lines where at 599 px it is one (600x400, Bigger
2: 193 to 407 wide). The body notes it. FIX: `replay.css` only, when next touched.

### N-3 Nit

UNIT: `ControlsBanner.svelte`, `.line.wraps`. REASON: the wrap is on for every slide and width in a replay, so the
strip grows by a row when a replay opens in a narrow window and shrinks when it closes; the new case measures only
the keyboard slide at 640x360. EXPECTED: a look at the touch and pad slides in a replay at the three sizes at the
slice's last look. FIX: none asked here.

### N-4 Nit

UNIT: `debug-window.spec.ts`, the finger case. REASON: it runs on the small phone only, through Chromium's own
touch call, so no WebKit finger is tested on the debug window. `?debug` is a maker's tool, not a player's screen.
FIX: none asked here.

### P-1 Pre-existing

UNIT: `replay.css`, the sign on a wide stage. REASON: the sign lies over the game's middle HUD chip for its two
seconds (640x212, 640x360, 600x400, 768x1024: every measure met a `.chip`). Already in the design round audit
(`1be1c00`) and in the body; not part of F1.

## Edge cases

- Leaving mid-request: nothing in this change makes a request; the sign follows a file the browser has already
  written. The save journeys (`save-replay.spec.ts`, 52 passed with `replay.spec.ts`) ran. PASS.
- Slow or failed network: the same; no fetch is added or changed. The same run. PASS.
- The smallest phone: the sign measured at 320x568 and 360x640 (above), and the small-phone profile ran all four
  journey files (100 passed across both profiles). PASS.
- WebKit: not in this container. CI's browser pieces 1 to 10 at `6989723` run the tablet (WebKit) profile for
  `save-replay`, `replay` and `controls-banner`; all ten and `browser-all` are green. PASS.

## CI at `6989723`

Read after every job ended: `plan`, `rules`, `lint`, `typecheck`, `test`, `build`, `budgets`, `commit-authors`,
`private-names`, `preview`, `browser 1 of 10` to `browser 10 of 10`, `browser-all`, `gate`: all success. Two more
check runs named `commit-authors` and `private-names` show cancelled; each has two other runs of the same name at this
commit that are green.
