# Step 8 Record and replay: the Gauntlet

- Task: lead the Gauntlet for step 8 (Record and replay); read-only on code, this file is the lead's only file.
- Last commit: S8-1 merged as #193 (`main` a82c3c0, final head 786cbe5, "786cbe5 PASS"); this docs update 2026-12-15T11:37Z.
- Next step: S8-2 Examples (`examples/core/record-and-replay`) and S8-3 Site, briefs with the coordinator; then slice end SE-1 to SE-5.
- Open decisions: none. Every S8-1 piece met the bar (log below); leftovers are queue rows 8-n, 8-n2, 8-n3, DBG-n3.

Lead: Opus 5.5, medium (started by the coordinator). Builders and critics: Opus 5.5, medium, each its own thread
started by the coordinator. One reviewer after the last round: Fable 5.2, medium.
Spec: `docs/superpowers/specs/2026-12-09-step-8-record-and-replay-design.md` (merged in #185, `main` 0c00173).
Slice branch for S8-1: `claude/project-thread-ehbnvb`. S8-1c owns the pull request.

## Building beside step 7 (owner, 2026-12-09 14:03 UTC: "Yes", to building step 8 while step 7 wraps up)

The spec waited on step 7's retrospective; the owner's word lifts that wait. Step 7 (#190, branch
`claude/project-thread-gnqrva`) is not merged, and S8-1a must write files step 7 also changed (the six message
files, `parts.ts`, `formats.ts`, `host.ts`, `settings.ts`, `api.ts`, `start.ts`, `session.ts`, `Shell.svelte`,
`playwright.config.ts`). So the slice branch starts from step 7's head (4507071, a fast-forward of `main` df27703),
and the line counts are step 7's. The rules:

- Before each push a part fetches and merges, with a merge commit, both the slice branch and
  `claude/project-thread-gnqrva`. A merge that is not clean is a stop: the part tells the coordinator and edits
  nothing of step 7's.
- When #190 merges, the next part to push merges `main` instead. S8-1's pull request cannot merge before #190.
- No part fixes anything of step 7's. A step 7 bug found on the way goes to the coordinator for step 7's threads.
- Step 7's live-state files and Gauntlet file ride along until `main` brings their deletion; no part touches them.

## The bar (D4, taken 2026-12-09 06:40 UTC under the owner's overnight word)

Every criterion's own check passes when the critic runs it, and each changed screen matches its board of the mockup
(https://claude.ai/artifact/PgJPmYXJ5LUUBFUuRpTeES, the fourth version), measured from the pixels. No other game is
compared. **Rounds: at most 2 critique rounds per piece (owner, 2026-12-09 14:03 UTC).** A gap left after round 2
that is not Important becomes a queue row and does not hold the step. An Important gap left after round 2 is
reported to the coordinator as the slice incomplete, with the bar reached, the evidence and what is left.

A round is build, judge, fix, and the critic judges the fix. A fix nobody judged never passes. A critic is not the
review.

## Budgets at the start (counted by the lead at 4507071, `bun scripts/check-line-budgets.ts`)

`screens` 850 of 850, `start` 700 of 700, `pieces` 767 of 768, `look` 550 of 550, `touch` 457 of 460, `saves` 346 of
350, `play` 321 of 350, `navigate` 418 of 450, `debug` 214 of 350, `base` 774 of 800, core 2957 of 3500, 2d 802 of
1200. D3's split (`replay` 250, `fold` 150, `screens` 600 plus `root` 350, debug wiring out of `start`) is S8-1a's
first job; nothing else lands in `screens` or `start` before it.

## Pieces (each stays inside its part's files, as the spec's "Building S8-1 in parallel" table)

| Piece | Part | Criteria | Judged by |
|---|---|---|---|
| G1 parts and moves | S8-1a | D3, 23 | architecture test, budgets against the spec's parts table; `Shell.svelte` and `debug/wire.ts` moves each their own commit, `things`, `page`, `loop` journeys unchanged and green |
| G2 settings, formats, host, words | S8-1a | 8 (setting), 17 (row form), 24 (six languages) | unit cases run, each broken in a scratch copy and seen to fail; every new word in all six message files |
| G3 the loop's speed and share | S8-1b | 1, 2 | `loop.test.ts` counts at 1, 0.5, 0.01, 10; the same hash at tick 600 at 0.5, 1, 2 |
| G4 before-step and slow motion | S8-1b | 3, 6 | unit cases; `apart.test.ts`; hash unchanged with the calls |
| G5 the round | S8-1b | 5 | `round.test.ts`: every 37th tick, back and forth, from a load, 40,000 ticks bounded; `restoreState` used by `saves.ts` |
| G6 smooth drawing 2D | S8-1b | 4 | `places.ts` cases (15 px at 0.25, short turn, reset on new and restore); `draw.spec.ts` on Chromium and WebKit |
| G7 speed for the player | S8-1c | 7, 8 | `speedOf` cases; `game-speed.spec.ts` on three profiles: 90 ticks in 3 s at 50%, same hash, reload keeps 50% |
| G8 the replay | S8-1c | 9, 10, 12, 15 | `session.test.ts` spies; `replay.spec.ts`: HUD count rises, closes four ways, focus back, end hash `same`, saves untouched |
| G9 the bar | S8-1c | 11, 13, 14 | viewer and command-table cases; the bar measured at three sizes and the 212 px box against board 4; dots against `dotsFor` |
| G10 the strip | S8-1c | 16 | `hints.test.ts`; `controls-banner.spec.ts` by keys and pad |
| G11 drop-downs | S8-1d | 17, 18 | `fold/open.ts` cases; `drop-downs.spec.ts` by touch, keys, pad; the tools' check of a section |
| G12 the folded cards | S8-1d | 19, 20 | measured in four languages and two text sizes against board 6; every changed journey step named |
| G13 the debug window | S8-1e | 21, 22 | `place.ts` cases; `debug-window.spec.ts` on `small-phone` and `computer`; buttons the same to the pixel; Speed line counts |
| G14 the whole | S8-1c | 24 | lint, knip, typecheck, unit tests, budgets, feature-map rows, the four edge cases, update time before and after |
| G15 the example | S8-2 | 25 | its harness cases on three sizes; the preview played; boards 1 to 5 |
| G16 the Site row | S8-3 | 26 | its two tests |

## Critics (fresh threads, Opus 5.5 medium, read-only)

| Critic | Pieces | Starts when |
|---|---|---|
| A, ground and core | G1 to G6 | S8-1a and S8-1b have reported their checks green on the slice branch |
| B, replay and speed | G7 to G10, G14 | S8-1c reports with all five parts in |
| C, drop-downs | G11, G12 | S8-1d reports |
| D, debug window | G13 | S8-1e reports |

G15 and G16 get one critic each when S8-2 and S8-3 report, with the same brief and their repo's skills.

The brief each critic gets:

> You are a Gauntlet critic for step 8 (Record and replay) in AutomataFramework/AutomataFramework, on Opus 5.5
> medium, with fresh context. You did not build this. Read `CLAUDE.md`, the skills `this-repo`, `build`, `review`,
> `visual-check` and `verify`, `REVIEW.md`, `docs/superpowers/owner-rules.md`, the spec
> `docs/superpowers/specs/2026-12-09-step-8-record-and-replay-design.md` and your rows of
> `docs/superpowers/audits/2026-12-09-step-8-record-and-replay-gauntlet.md`. Use Graphify. One command per Bash
> call, no pipes or chains; run gh and git from inside the checkout.
>
> Judge pieces [PIECES] on branch `claude/project-thread-ehbnvb` at the commit you name. The bar: the spec's own
> checks and the mockup (https://claude.ai/artifact/PgJPmYXJ5LUUBFUuRpTeES), no other game. Inspect the real output,
> never only the code: run each criterion's check yourself, with lint and `pnpm knip`; break the code on purpose in a
> scratch copy to see the check fail, then put it back; where a screen changed, shoot it at the three sizes and at
> 640 by 360 with the game's box 212 px tall, measure it and set it beside its mockup board; play is looked at 0.5 s
> and 3 s apart. A word broken mid-word is a cut word. Step 7's files are not yours to judge.
>
> You change no file in the repo, commit nothing and push nothing. Report to the Gauntlet lead (thread "Build step
> 8 Record and replay"): per piece, MEETS THE BAR or NOT YET, the commit, what you ran and its result, and the one
> biggest gap as a finding (UNIT, TAG, REQUIREMENT, REASON, EVIDENCE, EXPECTED, FIX and the only files the fix may
> touch). Smaller gaps follow as a short list, each marked Important or Nit. There are at most 2 rounds per piece:
> when the lead sends you a fix commit, judge only the fix and report again.

## Approvals taken while the owner sleeps

The spec's table stands (D2 to D5). The owner is awake as of 2026-12-09 14:03 UTC, so the overnight word no longer
covers new approvals: a changed picture or a budget raise from here goes to the owner as a card through the
coordinator.

## Round log

- 2026-12-09T14:10Z: slice branch cut at 4507071; S8-1a and S8-1b asked of the coordinator.
- 2026-12-09T14:21Z: S8-1b reported at 4dbee3f (coordinator): G3 to G6, criteria 1 to 6, local checks green, WebKit
  left to CI. For S8-1c: `Round = { first, last, marks, end, parts }`; `recordRound(state)` gives `{ note, stepped,
  finish(state) }`; `seekRound` leaves queued sounds and cues for the session to drop (D5).
- 2026-12-09T14:20Z, the owner (card "Raise both"): `pieces` 768 to 780 and `play` 350 to 365; S8-1a writes it.
- 2026-12-09T14:23Z: critic A asked for G3 to G6 at 4dbee3f now; G1 and G2 when S8-1a reports.
- 2026-12-09T14:23Z, the owner: "Wait until 2D because 3D needs that too". Smooth drawing leaves step 8 (spec note
  at its top; queue row 8-i now waits on Pre-11; owner-rules line). G6 is dropped; G3 is game speed only (criterion
  1); G4 is slow motion only (criterion 6). S8-1b takes out of 4dbee3f: all of `packages/2d` and its README and
  feature-map rows, `stepShare`, the share in `startLoop`'s `draw` and `drawFrame`, `beforeStep`, and the restart
  count, with their tests, unless the round or slow motion needs one (then it says which and why).
- 2026-12-09T14:23Z, the owner: "Everywhere, if it goes over budget split it, do not ask me". A part over its
  budget is split, never raised or asked about (S8-1a is splitting `pieces` and `play` instead of the 14:20 raise).
  In the builder briefs' shared part.

### Round 1, judge: critic A at 4dbee3f, first half (2026-12-09T14:25Z; report `/mnt/project-files/step-8-gauntlet/critic-a-round-1.md`)

- G5 MEETS THE BAR: 285 core and 2d cases pass; lint, typecheck, knip, budgets clean (core 3183 of 3500); 7 breaks,
  6 caught. S8-1b stayed in its row (the 10 other files are step 7's, through the merge ac1e2e2); READMEs merge clean.
- Sent back to S8-1b with the 2D removal: Nit 1, one `round.test.ts` case that a checkpoint or slow moment asked
  during a jump is cleared by `seekRound` (the one break not caught).
- Left: Nit 2 (d7f9951 alone not formatted; the head is clean), no change. Out of the row, to the coordinator for a
  queue row: after an in-page load `context().now` keeps the old game's inputs (`wasPressed` on the first tick).
- For step 7, to the coordinator: #190's branch conflicts with `main` in `top-bar/top-bar.ts` (#191).
- G3, G4 wait for S8-1b's removal commit; G1, G2 for S8-1a.
- 2026-12-09T14:29Z: S8-1b's removal at 9d070f1: `packages/2d` back to 23383ea; criteria 1, 5, 6 kept; Nit 1's case
  added; core 3137 of 3500. S8-1e started (coordinator).

### Round 1, the fixes judged: critic A at 9d070f1 (2026-12-09T14:30Z). G3, G4, G5 MEET THE BAR. S8-1b is done.

Ran: core and 2d unit tests 265 pass; lint, typecheck, knip, budgets clean. No `stepShare`, `beforeStep` or
`restarts` left; core tests only added. Breaks: loop 6 of 6 caught; slow motion 5 of 6 (the one missed, removing
the cap at 1, changes nothing: the mark starts at 1 and keeps the slower); Nit 1's case red with either clearing
line removed. G1, G2 wait for S8-1a's full report.

### Round 1, judge: critic A at b3ddf30, second half (2026-12-09T14:45Z). G1, G2 MEET THE BAR.

S8-1a reported in full at b3ddf30. Ran: `pnpm test` 1054 pass; lint, typecheck, knip clean; journeys `things`,
`page`, `loop` on `small-phone` and `computer` 49 pass, 9 skipped, none edited; compiled messages match a fresh
compile. Moves are own commits (4954ee3, 5bd9344). Splits under the owner's 14:23 rule: `base` 505/600 + `settings`
298/400, `pieces` 398/450 + `host` 387/450, new `speed` 0/100. 15 breaks, 14 caught. 22 words in six languages.
Files outside the row each have their reason in the commit.
- Sent back to S8-1a: Nit 3, a `gameSpeed` kept as the text "70" loads back as text (no test catches the number
  check): add `"70"` to the odd values in `settings.test.ts`.
- Budgets ahead: `banner` 573/575 with S8-1c's ~16 lines, `debug` 288/350 with S8-1e's ~57: S8-1a splits both
  before they are hit. S8-1c added core's `takeSounds` export in its own commit (critic B checks it).
- 2026-12-09T14:48Z: S8-1e reported, work 628b57e, head 4746339 (`debug-frame` 127/150, `debug` 338/350); its two
  Speed tick cases wait on S8-1c's `speedOf`. Critic D started on G13.
- 2026-12-09T14:51Z: Nit 3 closed at 0df7919 (50bd2ff): the case goes red with the number check removed. Critic A
  is done: G1 to G5 MEET THE BAR, nothing open.

### Round 1, judge: critic D at 4746339 (2026-12-09T15:00Z; report `/mnt/project-files/step-8-gauntlet/critic-d-round-1.md`)

G13 MEETS THE BAR for all judged now: criterion 21 whole; 22's DBG-b, Speed line, first line, Normal, DBG-n1,
DBG-n2; the slow network. Ran: lint, typecheck, knip; `bun test` 1062 pass, 1 fail (`select-browser-tests.test.ts`
timeout, not S8-1e's, not rerun); `debug-window.spec` 10 of 12 (the two speed counts wait on `speedOf`); `things` and
`page` 26 of 26. Folded bar clear of chip, pause and controls at four sizes and the 212 px box. S8-1e's "100 ms cap
must scale" claim is false (`loop.ts` caps then multiplies); no change.
- Important, against the spec: 1,200 ticks in 2 s at 10x cannot be read in a 360-tick round. Spec criterion 22 now
  reads 180 give or take 36 in 0.3 s from the round's start (same rate and band). Sent to S8-1e: the Speed case sets
  10x (and 25%) on the menu before New game. Round 2 judges that and the two counts once `speedOf` is in.
- Nits to the queue (row DBG-n3): `follow()` forces a layout every frame while folded; a one-frame reflow of the
  buttons on first open; the journey runs two sizes, not three (critic's tablet run passes). Budget note: `debug` 337
  plus `debug-frame` 127 against a planned 290 (`wire.ts` came in at 74, not 45); inside the budgets.
- 2026-12-09T14:58Z: S8-1c pushed bb7eb93 (merged slice 1221b7b and step 7's 6ff3432); new parts `strip` 100,
  `round` 150, `watch` 100; `banner` 520. It wrote `parts.ts` and `check-line-budgets.test.ts`, S8-1a's: critic B
  reads that each change is only the new rows.

### Round 2 (last), judge: critic D at 411c38e, fix b246963 (2026-12-09T15:12Z; `critic-d-round-2.md`). NOT YET, one Important.

The fix is right (spec line 374, `debug-window.spec` 14 of 14 on both profiles, both Speed cases red without the
debug factor). Important: the 10x count is flaky, 17 of 18 with `--repeat-each 3` (40 off, band 36), because the
runner times the 0.3 s across two round trips. Out of critique rounds, so the lead's call: a flake may not ship, the
fix is bounded, and a program can judge it. S8-1e times the window inside the page (one evaluate: tick and
`performance.now()`, a 0.3 s `setTimeout`, ticks and elapsed back; 600 ± 120 a second at 10x, 15 ± 3 at 25%, 60 ±
12 at Normal; spec line unchanged), files `debug-window.spec.ts`'s two Speed cases only. Its check is the program:
`--repeat-each 5` on `small-phone` and `computer`, every run green, the counts in the report. The pull request's one
reviewer reads that fix as part of the whole. Nit (second-frame gate has no steady check) goes with it if it fits in
the same file, else to row DBG-n3.
- 2026-12-09T15:21Z: S8-1e's last fix e5dc263 (head 8607faf), `debug-window.spec.ts` only: one helper
  `ticksPerSecond` timed in the page (15±3 at 25%, 60±12 Normal, 600±120 at 10x) and the second-frame nit. Program
  check: `--repeat-each 5` on `small-phone` and `computer`, 70 of 70 twice; the break turned it red. G13 MEETS THE
  BAR. S8-1e done. S8-1c: the base-text 16 px red was `shell.css`'s `@source` missing `root/`, fixed in 9525dc4.
- 2026-12-09T15:29Z: S8-1d reported, work 897f7cc, head 26c3a52: `bun test` 1100 pass, 1 fail (select-browser-tests
  AC2, the same at b3ddf30); `drop-downs.spec` green; 4 journey failures it says also fail at b3ddf30 (critic C names
  each and checks that claim at b3ddf30); budgets `screens` 578/600, `controls` 400/400, `fold` 96/150, `shows`
  53/100. The lead's call on criterion 19: in the 212 px box the closed list may scroll (four 44 px headings do not
  fit about 106 px; board 6 draws it so); spec line changed, every heading and Back reachable. Critic C started.
- 2026-12-09T15:57Z: S8-1c reported, report 1f7ecc7, head c6435a3 (slice and `main` merged; step 7's #190 landed).
  lint, types, shell unit 408, knip, budgets pass; `controls-banner` 42, `game-speed` 16, `replay`/`loop` 38 on
  `computer` and `small-phone`; WebKit is CI's. New parts `round` 150, `strip` 100, `watch` 100. Critic B is split
  in two to judge at once: "replay and speed" (G7, G8, G14) and "replay bar" (G9, G10). CI reds S8-1c saw at 411c38e
  (`letters.spec` 22, `small-screens` 20 ko) are step 7's files, read against `main`'s run at ba090cb.

### Round 1, judge: critic C at 26c3a52 (2026-12-09T16:08Z; `critic-c-round-1.md`). G11 NOT YET, G12 NOT YET.

Clean: lint, typecheck, knip, budgets; `pnpm test` 1101 pass. S8-1d saw green because 897f7cc lacked 9525dc4 (text
stuck at 16 px); at real sizes `drop-downs.spec` criterion 19 is red in 3 of 4 runs. Sent back to S8-1d, all
Important: C1 (19) a heading on two lines at 360 wide, Bigger 2 and dyslexia letters; row words cut (en, es, pt); in
the 212 px box no whole row under the open heading at Bigger 2 and es/pt dyslexia (5 px short). C2 (20) `look.spec`
and `motion.spec` red, new: steps inside closed drop-downs with no `openSection`. C3 `menus-help:75` red, new (Colours
2.5 px under the fade). C4 (17) `sections.ts` `lineOf` can name the wrong line; tests match only `line \d+`.
`controls` 400/400 and `look` 550/550 full: S8-1a splits first if C1 needs a line there. The 8 letters and languages
failures at b3ddf30 are green at 26c3a52 (the 16 px cause). For S8-2: Examples `move-with-anything` and
`settings-for-everyone` lose "Tap instead of hold" on this shell (no `"from": "tap"` row): S8-2 adds it.

### Round 1, judge: critic B (bar) at c6435a3 (2026-12-09T16:09Z; `critic-b-g9-g10-round-1.md`). G10 MEETS THE BAR, G9 NOT YET.

G10: unit cases and a break caught; `controls-banner.spec` 19 pass, 2 skipped; case 16 10 of 10 with `--repeat-each 5`;
"6, 15" hides no bug (the lose card's second button is now Watch the replay). G9: viewer, commands, dots sound (3 of 3
breaks caught). Sent back to S8-1c, Important F1 (13): speed buttons spill out of the bar (computer en ended 987 vs
960; es biggest 1016; 212 px box es biggest Rápido off screen; upright small phone es ended three rows); the test only
measured at open and the bar's own box. Fix: Watch again as board 4's icon (aria-label kept), the bar fits, the test
measures after the end and every part inside. Nits to queue row 8-n2: no Replay chip, 48 vs 56 px, clock rounds not
floors, speed radios are Tab stops, a long clock instead of reopening in "6, 15".
- 2026-12-09T16:12Z, the owner: "for the replay one, we need a way of hiding and showing the UI so when people record
  it's not in the way". Drawn first (owner's mockup-first rule) as board 4b of the mockup (version 1796832824-ff10)
  and written as criterion 11a. It joins G9 and goes to S8-1c after F1, once the owner OKs board 4b.
- 2026-12-09T16:14-16:16Z, the owner, in place of the hide button: a Save that goes to the device, or to the host
  when sandboxed (Ruken, hook only); an MP4 at the size and frame rate played, well compressed, plus a picture of one
  moment. Board 4b redrawn (mockup version 1796833001-a055); criterion 11a rewritten. How the MP4 is made is an
  owner card (a new dependency is the owner's).

### Round 1, judge: critic B (replay and speed) at c6435a3 (2026-12-09T16:19Z; `critic-b-round-1.md`). G7 MEETS THE BAR, G8 and G14 NOT YET.

G7: `speed.test` 7 cases; `game-speed.spec` 8/8 on computer and small-phone, 8/8 on tablet in CI (run 48342991508;
c6435a3's own run was cancelled by a later push). 45217a7 is only the `takeSounds` line; `parts.ts` and the budget
test changes are only S8-1c's rows. CI's 6 red pieces are all S8-1d's (in its round 1 fix). Sent back to S8-1c:
- G8 Important: `replay.spec` 14,15 "sounds rise at Normal" cannot fail (counts since load, music included; a drain
  that drops all stayed green). Read `played()` before opening and expect a rise.
- G14 Important: (1) on tablet 9 of 18 replay cases skip, the drag and cancel among them, and the touch walk jumps
  with a mouse click: WebKit pointer capture is untested; (2) the pull request names one changed journey, 13 more
  changed against `main`; (3) the update-time median before and after is not in the body. The body also names the
  wrong file for 45217a7.
- Joined to F1: "Watch again" is text, board 4 draws an icon; three rows at the biggest text on the upright phone.
- Nits to row 8-n2: no feature-map row for the by-way plus reload case; the jump-to-0:05 HUD check reads the replayed
  state, not a value noted during the round.
- 2026-12-09T16:22Z, the owner: "Add mediabunny, but the layout is unelegant; put the record and screenshot icon
  somewhere else", "Especially on mobile". Board 4b redrawn (1796833397-2695): the capture buttons at the top right
  beside the cross, A (two buttons) or B (one Save that opens two), an owner card; criterion 11a updated. The
  owner-rules line for Mediabunny goes in with the build.
- 2026-12-09T16:27Z: S8-1c's round 1 fixes, head 2e7320f: F1 5cc5f9d (Watch again icon; the bar widens to the box
  less 16 px, then the speeds wrap; journey 13 measures the ended bar and every part inside, ja and pt added, 24 of
  24); G8 15432ef (rise of at least 3, red with the drain dropping all); G14-1 touch walk by `touchscreen.tap`, drag
  and cancel on computer and WebKit tablet (no touch drag in Playwright, so skipped on small-phone); G14-2 body lists
  13 journeys; G14-3 update median 0.1 ms on `main` and branch (p90 0.2). Both critic B threads judge round 2.
  New piece G9b (criterion 11a, Save video and Save picture) waits on the owner's placement card; its own 2 rounds.
- 2026-12-09T16:34Z: S8-1d's round 1 fix 3a9c63c (pushed as 6e926b6): C1 no row word cut (a row keeps its longest
  word whole and drops its setting below), short box top padding trimmed; C2 `look` and `motion` open their
  sections; C3 a reveal in `fold/drop.ts` used by `navigate.ts` (449/450); C4 `lineOf` matches the id line, tests
  assert 14 and 19. Two cases of criterion 19 no layout can meet; the lead's call, spec changed: a heading that cannot
  fit one line breaks at a space, never mid-word; in the 212 px box with dyslexia letters at those sizes the heading
  shows whole and the first row is one arrow or scroll away. S8-1d changes test 19 to the new words (named in the
  pull request as a check changed with its criterion), then critic C judges round 2.

### Round 2 (last), judge: critic B (bar) at 2e7320f, fix 5cc5f9d (2026-12-09T16:37Z; `critic-b-g9-round-2.md`). G9 MEETS THE BAR, one gap in its check.

F1 fixed: the icon keeps its name; every part inside the bar, playing and ended, all sizes and text sizes; 2 rows on
the upright phone, 1 in the 212 px box; journey 13 24 of 24 plus 12 of 12 at the tablet's size; two breaks went red.
F2, Important, the check only: journey 13's ja and pt looks run in English (the test game lists en and es). The
product was measured by the critic in real Japanese and Portuguese at four sizes: fine. Out of rounds; the lead's
call: a check that does not test what it names may not ship, the fix is bounded and checks itself. Sent to S8-1c:
those looks play `builtWithSix()` with `languagePicked`, and each first asserts Slow reads that language's word.
Nit to row 8-n2: on a wide stage at the biggest text the line drops to 120 px and the dots crowd.
- 2026-12-09T16:42Z: F2 fixed at d165977 (head 1d6f033), `replay.spec.ts` only: on the two-language build the ja look
  fails ("Slow" against "おそい"); with the fix 24 of 24 on computer and small-phone. G9 closed.

### Round 2 (last), judge: critic B (replay and speed) at 2e7320f (2026-12-09T16:53Z; `critic-b-round-2.md`). G8, G14 MEET THE BAR.

G8: red with the drain dropping every sound (expected at least 8, got 5), green put back. G14-1 from CI 48352630681
at 48697fa (same `replay.spec`): on tablet the touch walk, drag and cancel (`replay.spec:333`), criterion 13 12/12,
`game-speed` 8/8 pass. G14-2 and G14-3 in the body. That run's two red pieces are `drop-downs.spec:249` (criterion
19, 212 px box), S8-1d's, in its round 2 fix. Lead lesson: each lead-file push to the slice branch cancelled the
pull request's running CI (three runs lost); the lead now commits its log locally and pushes it only with a builder's
push window or at a milestone.
- 2026-12-09T17:07Z, the owner (card): "A: two buttons beside the cross". G9b (criterion 11a) starts: words and the
  host member by S8-1a, the build by S8-1c; then one critic, at most 2 rounds.
- 2026-12-09T17:10Z: S8-1a's G9b part at 365520e: eight words in six languages ("Ruken" a `{host}` input), seam
  `Host.files = { sandboxed, hostName?, saveFile(file, name) }` with a download stand-in at
  `make-host/downloads.ts`; tests first; `host` 402/450, `facade` 237/250. S8-1c building.

### Round 2 (last), judge: critic C at 65f883f (2026-12-09T17:15Z; `critic-c-round-2.md`). G11, G12 MEET THE BAR.

C1 to C4 fixed. At 48697fa: lint, typecheck, knip clean; unit 1100 pass, 1 fail (the known AC2 timeout); `look`,
`motion`, `menus-help`, `drop-downs` 45 pass; the 14 journeys the row classes reach 160 pass. At 65f883f:
`drop-downs` and `menus-help` 19 pass; CI 48355871793 all green, criterion 19 on small-phone, tablet (WebKit),
computer. The two-line exception hides nothing (first rows 62 to 84 px in its 14 cases). Spare room in the 212 px box:
13 px or more on every drop-down's first row; least anywhere 1 px on Controls' plain "Tap instead of hold" row (not
in a drop-down). Nits to row 8-n3. All pieces of S8-1 meet the bar but G9b (building).
- 2026-12-09T17:54Z: S8-1c reported G9b, work 99cd363, head 26b50b4: placement A; PNG at canvas size; MP4 H.264 60
  fps at canvas size, 0.15 bits per pixel per frame (8.3 Mbit/s at 720p), sounds AAC or Opus; saving bar with Stop;
  pad X video, Y picture; `host.files` seam; film icon hidden without H.264; Mediabunny 1.66.4 pinned; new part
  `film` 298/300. Known gap: the strip still shows the replay keys while saving (board 4b draws "Stop Esc"). Critic
  "Critique step 8 save video" judges G9b at 26b50b4; it checks the strip gap, Mediabunny's age, and that the
  owner-rules line is in.

### Round 1, judge: critic G9b at 26b50b4 (2026-12-09T18:03Z; `critic-g9b-round-1.md`). NOT YET, 3 Important, plus one of the lead's.

The MP4 is right: H.264 High, 1120x630 (the canvas), 60 fps, 360 frames for 360 ticks, Opus stereo; decodes whole in
ffmpeg, plays in Chromium; last frame against the end PNG 43.8 dB PSNR. Mediabunny 1.66.4 published 2026-11-24 (15
days). Sent back to S8-1c:
- F1: WebKit never makes a video (the case skips touch profiles though tablet shows the film camera); tablet's
  picture case red in CI 48366961849 (WebKit names the file with underscores). `save-replay.spec.ts` only.
- F2: nothing checks the video has sound (removing the track stayed green). The journey reads the audio track.
- F3: the strip shows the replay hints while saving; board 4b draws Stop (Esc, B). `hints.ts`, its caller, tests.
- F4 (lead): the chunk is 763 KB (192 KB gzipped), loaded at start by any game with a replay button, against the
  "about 17 kB" the owner was told. Import only the MP4 writing and encoding pieces, load them on the first press of
  the film camera (and keep the offline case: a game that is offline after load still saves), and state the chunk's
  size in the body. If it cannot come near the documented size, say why with numbers; the lead tells the owner.
Untested players (Safari, QuickTime, Windows Photos, phone galleries) with Opus in MP4 go in the owner's walk (SE-4).
- 2026-12-09T18:23Z: S8-1c's G9b fixes at 0a45005 (head d63958f): F1 video case on tablet, names accept space or
  underscore; F2 audio track read (codec, length, loudness), red without it and with silence; F3 the strip shows only
  Stop while saving (`banner` 514/520); F4 chunk 240,706 B (60,828 B gzipped), from 763 KB, loaded when a replay
  shows its buttons; the MP4 writing path cannot reach 17 kB (box writer, codec configs, encoder wrappers): the lead
  tells the owner. Sound mixdown split to `sound/mixdown.ts` (`film` 246/300, `sound` 192/200). Critic round 2.

### Round 2 (last), judge: critic G9b at d63958f (2026-12-09T18:30Z; `critic-g9b-round-2.md`). F2, F3, F4 MEET THE BAR; F1 NOT YET on WebKit.

F2 red with the track removed; F3 red with the saving line removed, Stop in six languages; F4 chunk 240,706 B
(60,827 B gzipped); MP4 writing alone is 132 kB (33.8 kB gzipped), so 17 kB is not reachable. F1: names fixed (CI
48373075127 piece 6); the video case on WebKit is red at `save-replay.spec.ts:198`, last frame against the end PNG
154 apart (limit 100). Out of rounds; the lead's call: this may be a real fault on the owner's iPad, so it holds the
slice, and the unchanged check in CI on WebKit is the judge. Sent to S8-1c: attach the last frame and the end PNG as
CI artifacts on WebKit, find which is wrong, fix at the source (`film/film.ts`, e.g. read the canvas straight after
`draw()` or with `preserveDrawingBuffer`), check unchanged.
- 2026-12-09T19:28Z: F1 on WebKit fixed at 1280b2a (WebKit flipped the GPU canvas; each tick is copied with
  `drawImage` into an even-sized plain 2D canvas in the same task, and the copy is encoded); the tablet video case
  passes in CI 48383855386 with the check unchanged. **G9b MEETS THE BAR. Every S8-1 piece meets the bar.** The gate
  is red on three things outside 11a, each routed: the browser-shards unit test (`select-browser-tests` AC2, 5088 ms
  against 5 s; green on `main`, red on the slice in CI and in every critic's run) and browser piece 4 cut at its
  10-minute limit, both to S8-1c as the pull request's owner; `debug-window.spec` 21 failed once on small-phone, a
  flake, to S8-1e's area (a file in `docs/superpowers/flaky/` and a fix, never a rerun).
- 2026-12-09T20:24Z: #193's gate green at 4bd26b4 (ci 48395745624), slowest piece 390 s, nothing rerun: 6d6e791
  sped up the shards test and fixed the debug-window test; 4bd26b4 adds `weigh()` (a pair with no recorded time
  weighs the 90th percentile; owner card "Yes, count them as long"). The Gauntlet for S8-1 is over; the one review
  (Fable 5.2 medium) is asked of the coordinator at 4bd26b4.
- 2026-12-09T21:05Z to 2026-12-15T11:37Z: review audit 1 "4bd26b4 FAIL: 4 important" (a9c295c), fixed in 786cbe5,
  rechecked "786cbe5 PASS"; #193 merged to `main` as a82c3c0. The recheck's one nit (the drop-downs focus case's
  first check cannot fail) joins row 8-n. Paused for usage from 21:04 UTC 12-09; picked up 12-15 11:36 UTC with
  S8-2 Examples and S8-3 Site, on a framework preview with #193 (183 or later).
