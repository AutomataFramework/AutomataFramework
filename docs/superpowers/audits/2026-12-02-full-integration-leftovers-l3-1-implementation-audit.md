# Implementation audit 1 of #122, full stack leftovers L-3 (FI-2-n, FI-3-c): e169082 PASS

- Current task: the one review of draft #122 (lane 2) at e169082, against plan #119's L-3 section.
- Last commit: e169082 (the pull request's head). This file is the only thing this session commits.
- Next step: the builder posts the verdict line; auto-merge on green CI.
- Open decisions: none.

Reviewer: Fable 5.2, medium, a fresh session that built none of this. Read from `main` (78d29a9): `REVIEW.md`, the
`review` and `visual-check` skills, `docs/superpowers/features.md`. Read from the pull request: its body, the diff
`78d29a9...e169082` (two commits, both by McThayDT; 8 files, +63 -20), and the plan's L-3 section and D1.

## Criteria

| Criterion | Verdict | Evidence |
|---|---|---|
| L3-1 the menu shows the line in English, and in the newcomer's Spanish | pass | The preview's starter (a fresh, one-language game) shows "Walk the white square onto the yellow one, three times." under "My game", above the buttons, at 360x640, 810x1080 and 1280x720 (walk below). The journey reads the English line after picking English, clears the stored choice, reloads, picks Español and reads the Spanish line before "Juego nuevo" (`newcomer.spec.ts` step 4). CI's six browser pieces passed: see "Checks". The body marks the iPad walk "assumed to pass, not tested", as the criterion allows |
| L3-2 `automata check` passes as made and after Spanish | pass | `start.test.ts` "the starter as made checks" (`templateGame()`, code 0) and the two-language helper, which now keeps the starter's `howToPlay`; the journey runs `npm run check` before and after it adds Spanish. `pnpm test` here: 592 pass, 0 fail |
| L3-3 a fresh starter lists only `en` and has no `es.json` | pass | The journey asserts `languages` equals `['en']`, no `messages/es.json`, and the English line, before it writes anything. On the preview: `/starter/automata.json` lists `["en"]`, and no language question was asked on any of the three sizes (the questions seen: turn sideways on the two upright sizes, then flashing lights) |
| L3-4 `tests/no-content.test.ts` passes, still catches the two, and moves nothing else | pass | Its diff is the comment, the one allowed path, and the planted swap (`template/messages/en.json` moves to the let-through group, `template/messages/es.json` takes its place as caught); `shell/messages/fr.json` is still planted as caught. It passed in `pnpm test` here |
| L3-5 one plain sentence | pass | Ten words, one sentence, no game word. It names the two things on the screen by their colour and says how many times |
| FI-3-c one comment, nothing else | pass | `test-game/src/game.ts`: the `catchStars` doc comment only. `catchStars` is not exported and is called only inside that file (text search; Graphify does not know the symbol at its index, 44dce83) |

## The walk of the preview

`https://pr-122-automata-framework-preview.ruken-beta.workers.dev/starter/`, whose `screens/menu.json` holds the new
line, so it is this pull request's build. Chromium at three sizes; the tablet here is Chromium at the iPad's size with
touch, since this container has no WebKit (CI's tablet is WebKit). Measured from the page and the pixels.

| | Small phone 360x640 | Tablet 810x1080 | Computer 1280x720 |
|---|---|---|---|
| The line: size, rows | 17px, 2 rows, 323 wide | 17px, 2 rows, 388 wide | 22px, 2 rows, 502 wide |
| Title, line, button (top to bottom) | 456, 505, 558 | 459, 508, 562 | 255, 319, 388 |
| New game button | 323 by 60 | 388 by 60 | 502 by 77 |
| Overlaps, parts off the screen, clipped words, page scroll | none | none | none |
| With a save (Continue above New game) | no overlap, all on screen | no overlap, all on screen | no overlap, all on screen |
| Play at 0.5 s, holding right | player x 110, reached 0 | the same | the same |
| Play at 3.5 s | player x 304, reached 1, the yellow square moved to y 140 | the same | the same |
| Errors on the page | none | none | none |

- Contrast: the line is rgb(76, 88, 102) on the card's rgb(244, 246, 248) (read from a pixel of the card): 6.70 to 1.
- Bigger text on the small phone: at step 1 the line is 19.55px, at step 2 it is 22.1px; at both, nothing overlaps
  and nothing leaves the screen (button 311 by 77 at step 2).
- Looks apart: the player and "reached" both changed between the two looks; the pictures are in the project files,
  `audits/l3-starter-line-screens-e169082/` (`<size>-1-menu`, `-2-play-0.5s`, `-3-play-3.5s`, `-4-pause`,
  `-5-menu-with-save`, and `small-phone-6-menu-text-<step>`), with `log.json`.
- The test game's preview was not walked: its change is a comment.

## Standing rules

- Create, read, update, delete: nothing a person makes is added. The save made in the walk came back as Continue.
- Drunk grandma: one main action each time (New game, or Continue once there is a save); the line is plain.
- No approved picture moves: `tests/golden/` holds none, so no screen waits on the screens page.
- Keyboard: the line is words, not a control, so the focus order is as before. The screen's narration list reads
  every `text` part (`Screen.svelte`), so the line is read out with the title.
- Names: `howToPlay` is full words. No private game name. Both commits carry `Checked:` and the McThayDT identity; the
  live-state file is gone at e169082. The body ends "Requested by **McThayDT**".
- Feature map: no new journey; the newcomer row still names its test, letter for letter.

## Checks

At e169082 here: `pnpm lint` (clean), `pnpm typecheck` (0 errors), `pnpm test` (592 pass, 0 fail). Not run here: the
browser tests (`pnpm test:browser`). CI ran them at e169082: "browser 1 of 6" to "browser 6 of 6" all ended in
success, with `lint`, `typecheck`, `test`, `build`, `budgets`, `rules`, `preview`, `private-names` and
`commit-authors` (read from GitHub's check runs after the last piece ended; `browser-all`, the roll-up, was still
running). `playwright.config.ts` runs the newcomer journey on small-phone, tablet (WebKit) and computer; this audit
did not open the pieces' logs to see which piece ran it.

## Findings

No Important finding.

- N1. UNIT: `packages/tools/tests/journeys/newcomer.spec.ts`. TAG: Nit. REQUIREMENT: L3-1, as far as a test goes.
  REASON: the browser reads the English line only on the build that already has Spanish; no test opens a fresh
  one-language starter and reads the line on its menu. EVIDENCE: the two `getByText` lines both come after step 3
  writes `es.json`; the fresh case was seen by this walk on the preview, and the file checks cover the words.
  EXPECTED: the as-made game's menu is read once. FIX: when that file is next touched, one read of the line on an
  as-made build (`tools/tests/lib/built-game.ts` already builds one); that file only.
- N2. UNIT: the pull request body, `## Reaches`. TAG: Nit. REQUIREMENT: FI-2-r (name every reader of a changed
  folder). REASON: it leaves out two readers of the template the plan's own Reaches names:
  `scripts/check-line-budgets.ts` (the template's 700-line budget) and tools `tests/lib/tools.ts` (`templateGame`).
  EVIDENCE: text search of e169082; both ran green (CI `budgets`, `pnpm test`). EXPECTED: both named. FIX: the body
  only; no symbol's caller is missing, since no exported symbol changed.
- P1 (known, queued in the page follow-ups row; not from this change). On the small phone the "no graphics card" note
  sits over the top of the screen in play. Seen again here on a machine with no graphics card; it covers neither the
  line nor a button on the menu.

## Verdict

e169082 PASS.
