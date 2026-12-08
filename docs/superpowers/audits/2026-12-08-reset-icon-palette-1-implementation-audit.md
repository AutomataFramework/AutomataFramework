# Reset icon and palette colours: implementation audit 1

- Current task: review of #145 (lane 2, `packages/shell/`), round 1.
- Last commit judged: `4f4c8f9` (4f4c8f93c00a95139090bc544a1c5a7ea91fff75), base `2fd836a`. Written 2026-12-08 13:46 UTC.
- Next step: the builder fixes I1 to I3; this reviewer rechecks only the fix diff.
- Open decisions: none for the owner.

**4f4c8f9 FAIL: 3 important**

Reviewer: Fable 5.2, medium. `REVIEW.md` and the feature map were read from `main` (2fd836a).

## What was asked

Two owner choices of 2026-12-08, mockups OK'd 13:19 UTC:

1. Each control row is put back by a reset icon, not words, with no caption and no tooltip; a name for screen readers
   is fine; "Put the controls back" stays as words.
2. A palette recolours only the colours that matter (players, HUD), never the whole picture; Normal looks as today; a
   game names its own colours per palette in its theme and the shell hands over the ones in use.

## Acceptance criteria

| # | Criterion | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Reset is a wordless button with an icon, no `title`, 44 by 44 or more, named "Put {action} back", works by keys and click | PASS, but see I1 for where it is drawn | Measured in Chromium at 360x640, 810x1080 and 1280x720, English and Spanish, text 0 and 2, contrast 0 and 2 (24 runs): every reset is 44 by 44, `title` null, inner text empty, name "Put Move back" / "Dejar Moverse como estaba". Arrow keys walk Put Move back, Jump: Space, Jump: Add a key, Put Jump back, each with a ring; after a mouse click the button holds no ring. CI: `remap-extras.spec.ts:88` passed on `computer` (browser 6 of 6) |
| 2 | `playerColours` starts on the Soft look, gives the theme's colours on Normal, the palette's after, and tells listeners only of a real change | PASS | `packages/shell/tests/features/theme/player-colours.test.ts`, 3 tests, in `bun test --isolate` (713 pass, 0 fail, run here on 4f4c8f9) |
| 3 | The shell sets `playerColours` whenever the palette changes | **FAIL (I2)** | No test reads the store from a running shell |
| 4 | Every shell part is inside its budget | PASS | `bun scripts/check-line-budgets.ts` here: look 546 of 550, input 540 of 600, pieces 1194 of 1200, controls 681 of 700, screens 815 of 850, start 850 of 850. CI job `budgets` green |
| 5 | The settings example uses it and a harness case reads the square's colour under three palettes | **FAIL (I2)** | Ticked in the body, but no Examples pull request is open (`gh api repos/automataframework/automataframeworkexamples/pulls?state=open` gave none) |

## Findings

### I1. The reset icon drops to a line of its own, on the left, when a row is full

- UNIT: `packages/shell/src/features/controls-screen/ControlRows.svelte` (the `.reset` button in a `ui.setting` row).
- TAG: Important.
- REQUIREMENT: `REVIEW.md`, "A changed picture has the owner's approval"; the owner's mockup-first rule (13:10 UTC). The
  approved mockup (https://claude.ai/artifact/Fxgv8iDYH6Sfedg6ekCEp6, `project/Main.dc.html`) draws the icon as the last
  part of one line, at the row's right end, on every row, the Jump row with "Space", "X" and "Add a key" included.
- REASON: the row wraps, so once the caps fill the line the icon lands alone on a second line at the left edge. One
  row's icon is top right, the next one's is bottom left, and with no words there it reads as a stray button.
- EVIDENCE (Chromium, 4f4c8f9, measured from the page):
  - 360x640, English, text 0: "Put Move back" at x 278.6, y 176.7 (row 18.7 to 341.3, 59.5 high); "Put Jump back" at
    x 37.4, y 293.6, in a row 106.7 high.
  - 1280x720, Spanish, text 0 (the default size on a computer): "Dejar Moverse como estaba" at x 822.6; "Dejar Saltar
    como estaba" at x 413.4, y 280.6, row 389.2 to 890.8, 112.2 high.
  - 810x1080, Spanish, text 0 and 2: the same (x 229.9 and x 177.3).
  - 360x640, text 2, both languages: both icons at x 48.6, under their caps.
  - The live preview shows it too: `pr-145-automata-framework-preview.ruken-beta.workers.dev`, Settings, Controls, at
    360x640.
- EXPECTED: at the three sizes, in English and Spanish, at text 0 to 2, every row's icon sits at the row's right end on
  the label's line, as the mockup shows; caps that need more room wrap without moving it.
- FIX: `ControlRows.svelte` and, if a class is needed, `theme/classes.ts` (look has 4 lines left, controls 19). The
  check: in `remap-extras.spec.ts` test 3, the icon's right edge is at the row's right padding and its top is on the
  label's line, for every row. Run it on all three profiles by pressing a key first instead of skipping touch, so the
  tablet (WebKit) and the small phone measure it too.

### I2. Nothing checks that the running shell hands the colours over, and criterion 5 is ticked but not built

- UNIT: `packages/shell/src/features/screens/Shell.svelte` line 50; the pull request body.
- TAG: Important.
- REQUIREMENT: `CLAUDE.md`, "A check is a test that fails by itself" and "Report honestly"; criteria 3 and 5.
- REASON: the unit test calls `showPlayers` by hand. The one line that joins it to the palette setting has no test, and
  no game in this repo reads `playerColours`, so the owner's second choice cannot be seen or tried from this pull
  request's preview.
- EVIDENCE: `playerColours` appears only in `theme/default.ts`, `index.ts` and `player-colours.test.ts` (grep at
  4f4c8f9), so no test reads what line 50 of `Shell.svelte` sets (by reading, not by a mutation run). On the live preview, with "Red is hard to see" picked
  (`--player-1` reads `#0072b2`), the player's square in play is still white at 0.5 s and 3.5 s on all three sizes.
  Criterion 5 is `[x]` while its Examples pull request does not exist.
- EXPECTED: a journey fails when the shell stops setting the store, and it covers a palette picked in play's settings
  and one kept across a reload; the preview shows the player change colour; a box is ticked only when it is true.
- FIX: the shell's test game (`packages/shell/tests/fixtures/test-game/`) draws its player in `playerColours`, with
  Normal giving today's colour so every existing picture and golden stays as it is; `palettes.spec.ts` test 19 reads the
  player's colour under palettes 0 and 3 and after a reload; one row in `docs/superpowers/features.md`. In the body,
  untick criterion 5 and say it is the next pull request (Examples), or drop it from this one's criteria. Files: the
  test game, `palettes.spec.ts`, `features.md`, the body. No change to `packages/shell/src` is needed for this.

### I3. The owner's four instructions of 2026-12-08 are not in `owner-rules.md`

- UNIT: `docs/superpowers/owner-rules.md`.
- TAG: Important.
- REQUIREMENT: `CLAUDE.md`, "Owner instructions go to `docs/superpowers/owner-rules.md`, one dated line each, which
  every session loads."
- REASON: this pull request replaces two lines of the merged step 4 spec (criterion 3's "Put {action} back" words and
  the boundary "a game reads nothing new") on the owner's word, and that word is recorded only in the pull request body.
  The next session that loads the rules and the spec sees the old lines.
- EVIDENCE: the file's last line at 4f4c8f9 is "2026-12-08 12:20 UTC" (no Sonnet). Nothing for 13:09 (reset icon),
  13:10 (mockup first), 13:12 (no caption unless it fully makes sense) or 13:16 (recolour only what matters).
- EXPECTED: four dated lines, each quoting the owner, the 13:09 and 13:16 lines saying which spec lines they replace.
- FIX: `docs/superpowers/owner-rules.md` only. The spec file stays untouched (a spec edit would need a plan audit).

### Nits

- N1. `ControlRows.svelte`: the mockup's icon button is a circle; the build uses the theme's small corner, like the
  key caps beside it. Consistent with the look, so left as built unless the owner asks.
- N2. The body's WebKit line says CI's browser pieces run it. Test 3 is skipped on `tablet` (WebKit) and `small-phone`
  (browser 4 and 3 of 6); WebKit only draws the icon in a screenshot. I1's check closes this.
- N3. `## Reaches` does not say `Shell.svelte` is mounted by `start/start.ts` (Graphify at 2fd836a). No exported symbol
  of it changed.
- N4. `showPlayers` tells listeners when going from "Red is hard to see" to "Green is hard to see" although the shell's
  two colours are equal (two arrays with the same values). Harmless: a game redraws in the same colours.

### Pre-existing

- P1. At More contrast's top level the key caps on Controls are black with black words: "Arrows", "Space" and "Add a
  key" cannot be read (seen at 360x640 and 1280x720, contrast 2). `ui.key` and `ui.stickKeys` in `theme/classes.ts`
  lack the `in-[.contrast-2]:text-words` and stroke that `ui.step` has. This diff does not touch them. Queue it.

## Reaches and callers (Graphify, built at 2fd836a)

- `theme/default.ts`: imported by `start/start.ts` (`lookOf`, `softLook`), `host/host.ts`, `start/host.ts`,
  `parts/Dialog.svelte`, `parts/Popups.svelte`, `theme/css.ts` (type `Look`), `index.ts`; tests `default.test.ts`,
  `palettes.test.ts`. All are in the body. The two new exports have no caller yet (I2).
- `controls-screen/ControlRows.svelte`: drawn only by `screens/List.svelte`. In the body.
- `ui.button({ small: true })` is still used by `parts/Popups.svelte`, so nothing is left dead.
- Feature map: row "One action is put back on its own" still names test 3, whose title is unchanged.

## Standing rules

- Keyboard alone, focus only for keys: PASS (the walk above; ring `rgb(47, 91, 255)` 3 px, yellow at contrast 2).
- No two controls overlap: PASS for the rows. Icon 44 by 44 with no overlap in all 24 runs. (At text 2 the list scrolls
  under "‹ Back" and is clipped there, as before.)
- Contrast, measured: icon `rgb(19, 26, 34)` on `rgb(244, 246, 248)`; at contrast 2 white on black with a white edge.
- English and Spanish: PASS, the name follows the language.
- Normal looks as today: PASS. The menu and the Colours screen under Normal are the same bytes on this preview and on
  main's preview at all three sizes (sha256 starts: phone `f756f73d9157` / `bdb5b34ea417`, tablet `a20998ad4d4b` /
  `a0b3c4fa84a5`, computer `fe8834fba9dd` / `d16030d5755e`).
- No whole-picture filter: PASS, the diff adds none.
- Full-word names, no 2D or 3D form involved, patterns named (Observer, Decorator): PASS.
- Commit: author and committer McThayDT, a `Checked:` line, no trailers. Body ends "Requested by **McThayDT**".
- Preview link: PASS, first line of the body, answers 200. Looked at twice in play, 0.5 s and 3.5 s, on three sizes:
  tick 33 then 215 or 216, Time 6 then 3, Stars 0; no page errors.

## Edge cases

- Leaving partway: PASS. Run here on 4f4c8f9 (Chromium): a row put back and "Blue is hard to see" picked, then the page
  reloaded at once; kept `palette` 3, Jump on Space, `--player-1` `#d55e00`. CI: `palettes.spec.ts:21` (pick, reload,
  kept) passed on small-phone, tablet and computer.
- Slow or failed network: PASS. Same run with the page offline: the icon drew, the reset and the palette worked, and
  the page asked for nothing (0 requests).
- Smallest phone: **FAIL**, I1 (measured at 360x640).
- WebKit: no WebKit in this container. CI job "browser 6 of 6", `phone-webkit`, `look.spec.ts:121` at 375x667,
  667x375, 1024x768 and 1280x720 presses a key and shoots Controls, so WebKit drew the icon and the test passed; it
  asserts nothing about the icon (N2). `palettes.spec.ts` passed on `tablet` (WebKit), "browser 4 of 6". Counted as
  PASS for drawing; the placement is I1.

## CI at 4f4c8f9

Run 48072312493: commit-authors success, plan success, private-names success, rules success, test success, build
success, typecheck success, budgets success, lint success, browser 1 of 6 success (67 passed, 17 skipped), browser 2
of 6 success (68, 14), browser 3 of 6 success (61, 32), browser 4 of 6 success (49, 27), browser 5 of 6 success (72,
7), browser 6 of 6 success (76, 6), browser-all success, gate success. Run 48072312434: commit-authors success,
private-names success. Run 48072312516: preview success. None was red, so no log needed reading for a failure; the
browser logs were read for which profiles ran test 3.

## What ran here

`bun test --isolate` (713 pass); `bun scripts/check-line-budgets.ts`; a reviewer's Playwright file (not committed) for
the measurements and the offline run; a Playwright script against the two live previews.
