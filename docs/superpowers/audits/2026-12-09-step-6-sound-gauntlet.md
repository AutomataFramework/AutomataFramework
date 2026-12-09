# Step 6 Sound: the Gauntlet

- Task: lead the Gauntlet for step 6 (Sound); read-only on code, this file is the lead's only file.
- Last commit: 2fd9a34 (2026-12-09T03:03Z), merged with a330b33 as e1768fa.
- Next step: none for the Gauntlet but #186's fix (E2), judged by critic D, then its review; then the slice end.
- Open decisions: none.

Lead: Fable 5.2, medium. Builders and critics: Opus 5.5, medium, each its own thread started by the coordinator.
Spec: `docs/superpowers/specs/2026-12-09-step-6-sound-design.md` (merged in #175, `main` 8a43f40).
Slice branch for S6-1: `claude/project-thread-b85yrn`, cut from 8a43f40.

## The bar (owner, D3, 2026-12-09 02:22 UTC)

Every criterion's own check passes when the critic runs it, and each changed screen matches its board of the mockup
(https://claude.ai/artifact/5ZS5h1xqmK4P8SCCQkXMb8, version 1796782309-cc9f), measured from the pixels. No other game
is compared. Stop after 3 rounds and report the bar reached, the evidence and what is left.

**Added by the owner, 2026-12-09 03:22 UTC: "reminder that sound is not linear, it's logarithmic".** It joins the bar
of the pieces where a number becomes loudness:

- G7 (the mixer, `sound/sound.ts` `mix`): a slider's place maps to its bus's gain along a loudness curve, not a
  straight line. Judged by numbers: 0 gives 0 and 100 gives 1; the gain only rises with the slider; at 50 the gain is
  well under 0.5 (a squared curve gives 0.25, a 40 dB taper about 0.1); each equal step of the slider changes the
  level by about the same number of decibels over the top half. "30% off play" is a quieter level heard as such,
  stated in the pull request as the gain it now gives. Every existing journey line that reads a gain and changes is
  named with why. Applies to all four sliders, since one slider on another curve would be a fault.
- G4 and G6 (the fade), the lead's reading of the same words: part way through a change of track the two together
  are not heard to dip. Judged by numbers: at 0.75 s the squares of the two gains sum to between 0.9 and 1.1 (an
  equal-power fade), still 0 and 1 at the ends, still no jump mid-fade. Criterion 1's test (both strictly between)
  holds as written.

A round is build, judge, fix, and the critic judges the fix. A fix nobody judged never passes. A critic is not the
review: the one reviewer of the pull request comes after the last round.

## Pieces (the smallest that can be judged alone; each stays inside its part's files)

| Piece | Part | Criteria | Judged by |
|---|---|---|---|
| G1 parts and layers | S6-1a | D2, 22 (budgets) | the architecture test and `check-line-budgets.ts` run by the critic; `sound` moved with no change of its own |
| G2 setting, words, `touchStick` key | S6-1a | 9 (setting), 14 (key), Words | unit cases run; each broken on purpose in a scratch copy and seen to fail |
| G3 the journeys' profiles | S6-1a | 8, Safari's engine | `playwright.config.ts` lists read; core's `audio.spec.ts` run on `tablet` |
| G4 the director | S6-1b | 1, 2, 3, 4 | `director.test.ts` run; levels at 0, 0.75, 1.5 s; no jump mid-fade; purity (no Web Audio, `Date`, `Math.random`) |
| G5 the voices | S6-1b | 5, 6, 7 | `voices.test.ts` run; 40 asks leave the newest 16; 0, 0.099, 0.1 s; five speeds |
| G6 the adapter | S6-1b | 7 (hash), 8 (node reads), 10, 11 | `audio.spec.ts` on Chromium and WebKit; the state-hash twin test; one warning per id |
| G7 the mixer and the slider | S6-1c | 9 | `mix` cases; the slider by touch, keys and pad; the Sound screen measured against board 1, the short box too |
| G8 the test game heard | S6-1c | 8, 12, edge cases 1 and 2 | `sound.spec.ts` on the three profiles; the test API's levels and counts read by the critic in a running game |
| G9 a near miss | S6-1d | 13 | `controlMeant` cases; the journey; board 3's overlap case tried by hand |
| G10 the stick to the thumb | S6-1d | 14 | `floating.ts` cases; the journey; shots 0.5 s and 3 s apart against board 2 |
| G11 the starting places | S6-1d | 15 | `firstPlaces` cases; boxes measured on the upright small phone; a kept layout not moved |
| G12 the fingers | S6-1d | 16, 17 | the two-finger journey; 2d's cancelled-finger case |
| G13 the notice | S6-1e | 18 | overlap measured on four sizes and the short box against board 4 |
| G14 the pause word | S6-1e | 19 | the button's read-aloud name in English and Spanish |
| G15 the paired menu | S6-1e | 20 | measured on the sideways small phone and the short box against board 5; arrows by keys and pad; E2 |
| G16 the licence line | S6-1e | 21 | the tools test run; the chunks read |
| G17 the whole | S6-1c | 22 | lint, typecheck, unit tests, budgets, feature-map rows, changed journey steps named |
| G18 the example | S6-2 | 23 | its harness cases; the preview played; board 6 |
| G19 the Site row | S6-3 | 24 | its two tests |

## Critics (four briefs; at most two at once beside the two builders)

Each critic is a fresh thread, read-only: it commits nothing and pushes nothing, works in a scratch copy, and reports
to the lead by message. The brief each gets:

> You are a Gauntlet critic for step 6 (Sound) in AutomataFramework/AutomataFramework, on Opus 5.5 medium, with fresh
> context. You did not build this. Read `CLAUDE.md`, the skills `this-repo`, `build`, `review`, `visual-check` and
> `verify`, `REVIEW.md`, `docs/superpowers/owner-rules.md`, the spec
> `docs/superpowers/specs/2026-12-09-step-6-sound-design.md` and your rows of
> `docs/superpowers/audits/2026-12-09-step-6-sound-gauntlet.md`. Use Graphify. One command per Bash call, no pipes or
> chains; run gh and git from inside the checkout.
>
> Judge pieces [PIECES] on branch `claude/project-thread-b85yrn` at the commit you name. The bar is the owner's: the
> spec's own checks and the mockup (https://claude.ai/artifact/5ZS5h1xqmK4P8SCCQkXMb8), no other game. Inspect the real
> output, never only the code: run each criterion's check yourself; break the code on purpose in your scratch copy to
> see the check fail, then put it back; where a screen changed, shoot it at the three sizes (and 640 by 360 with the
> game's box 212 px tall), measure it and set it beside its mockup board; play is looked at 0.5 s and 3 s apart. A
> word broken mid-word is a cut word. Sound is judged by the numbers the test API and the gain nodes give.
>
> You change no file in the repo, commit nothing and push nothing. Report to the Gauntlet lead (thread "Lead the step
> 6 Sound Gauntlet"): per piece, MEETS THE BAR or NOT YET, the commit, what you ran and its result, and the one
> biggest gap as a finding (UNIT, TAG, REQUIREMENT, REASON, EVIDENCE, EXPECTED, FIX and the only files the fix may
> touch). Smaller gaps follow as a short list. When the lead sends you a fix commit, judge only the fix and report
> again.

| Critic | Pieces | Starts when |
|---|---|---|
| A, ground and core sound | G1 to G6 | S6-1a and S6-1b have reported their checks green on the slice branch |
| B, shell sound | G7, G8, G17 | S6-1c reports |
| C, touch | G9 to G12 | S6-1d reports |
| D, small screens | G13 to G16 | S6-1e reports |

G18 and G19 are judged by one more critic each when S6-2 and S6-3 report, with the same brief and their repo's skills.

## Before round 1

`main`'s push run on 8a43f40 (ci 48217142046) ended in success at 2026-12-09T03:01:19Z, read from GitHub: rules,
private-names, plan, budgets, build, lint, typecheck, test, browser 1 to 10 of 10, browser-all and gate all success;
commit-authors skipped (a push to `main`). The preview run on the same commit (48217142095) is success. So a red check
on the slice branch is the slice's own.

Budgets counted by the lead at a330b33 with `bun scripts/check-line-budgets.ts` (S6-1a in): `look` 550 of 550,
`pieces` 1177 of 1200, `screens` 812 of 850, `play` 646 of 650, `start` 687 of 700, `saves` 346 of 350, `sound` 86 of
200, `touch` 313 of 450, `facade` 201 of 250, core 2655 of 3500. `look` was already 550 on `main` (S6-1a changed no
file of it: `git diff --stat 8a43f40 a330b33 -- packages/shell/src`), 4 more than the spec counted at 86f838c. So
S6-1e has no line of room in `look`: the pop-ups' place changes inside the lines `theme/classes.ts` has, or the class
goes in `Popups.svelte` (the spec's own table says so); one line over is a card naming the part, never a quiet move.

## Approvals taken while the owner sleeps (to show them when they wake)

The owner, 2026-12-09 04:55 UTC: "I'm going to sleep, keep the work moving, I expect substantial progress; if you need
to raise a budget, do it; do not let the work stop moving, but stick to one slice at a time; anything that needs to
be approved is approved until I wake up, but have it ready to show me in case I think it shouldn't be approved". It
ends when the owner wakes. It lowers no lane and removes no check, review or hook. Each use by the Gauntlet is a
dated line here:

- 2026-12-09T05:35Z, the Gauntlet lead: if fix C6 (the touch controls' places chosen from the game box's own size)
  cannot fit in the `touch` part's 1 free line (449 of 450), S6-1d may raise `touch` by the lines it needs, at most
  to 480, in `parts.ts` with a line in `owner-rules.md` ("if you need to raise a budget, do it"). **Used: `touch`
  went from 450 to 460** in 10430f1 (the part is at 457), with its line in `owner-rules.md`; read by the lead from
  `git diff 9720fe5 619e38b`. To undo it, the fix would have to lose 7 lines or the part be split.
- 2026-12-09T06:13Z, the changed pictures of #177 (the review's finding I2): the spec asks that a changed picture go
  on the screens page for the owner before the pull request merges. The owner is asleep, so the pictures merge under
  the 04:55 UTC word, shown on the reviewer's page made at baaba9f, https://claude.ai/artifact/8ZD8sqL7rjVeySjAhgzzr4
  (35 pictures: the menu, Settings and Sound with the notice, play 0.5 s and 3.5 s apart, pause, at 360 by 640, 667 by
  375, 640 by 212, 810 by 1080 and 1280 by 720). They are built to the mockup the owner approved (D1). The owner
  approves or reverses them on waking; the "Approved screens" line in `history.md` is written only after they look.
- 2026-12-09T06:13Z, a rules file: #177 changes one line of the `verify` skill (the notice is at the bottom middle),
  which follows the code it describes; merged under the same word, shown here.

## Round log

- S6-1a reported at a330b33 (coordinator, 2026-12-09T03:04Z): its checks green by its own word; WebKit left to CI. It
  also changed three test files outside its list (`tests/scripts/check-line-budgets.test.ts`, shell
  `presets.test.ts`, `settings.test.ts`): critic A reads each and says whether it is the test of a file S6-1a owns
  (expected) or a loosened check (Important).
- S6-1b reported at e72d2ea (coordinator, 03:12Z): green by its own word, WebKit left to CI; one existing line of
  core's `audio.spec.ts` changed (blip twice in a frame became blip and chime, because of criterion 6).

### Round 1, judge: critic A at e72d2ea (2026-12-09T03:17Z, thread "Critique step 6 ground and core sound")

Ran: `bun test --isolate` 907 pass; typecheck and lint clean; budgets all inside (core 2933 of 3500); core's
`audio.spec.ts` on `small-phone` (Chromium) 12 of 12. Each break was made in a scratch copy, seen to fail, put back.

| Piece | Verdict | Evidence |
|---|---|---|
| G1 | MEETS THE BAR | nothing under `sound/` changed; a `touch` budget of 300 and the old layer order each failed their test |
| G2 | MEETS THE BAR | default 50, range to 101, `background` out of the names, `touchStick` any string, the Spanish word deleted: each failed |
| G3 | NOT YET | the lists are right as read, but `tablet` (WebKit) has never run: no WebKit in the container, no CI run on the branch |
| G4 | MEETS THE BAR | levels 0, 0.5, 1 at 0, 0.75, 1.5 s; a change mid-fade starts from 0.5; pure; three breaks each failed |
| G5 | MEETS THE BAR | a gap of `<=`, the newest thrown out, a spread three times too wide: each failed |
| G6 | NOT YET | Chromium: gains part way then 1, speeds 0.95 to 1.05, one warning per id, the twin hash passes; WebKit not run |

The four changed tests: none loosened (three are tests of S6-1a's own files; S6-1b's changed line was against
criterion 6 and is named with why).

Biggest gap (Important): criteria 8 and 11 and the Safari edge case have never run on WebKit. Fix: S6-1c opens the
draft pull request so CI's `tablet` piece runs core's `audio.spec.ts`; red goes to S6-1b (core `audio/` and its tests
only).

Sent back with it, to S6-1b (the lead's call):
- F1, Important, criterion 11 and "touch first": the spec's wake presses with a mouse even on the `tablet` profile, and
  `createAudio`'s wake listens once. A finger's first tap must be shown to wake sound on WebKit: a case in
  `audio.spec.ts` that wakes with `page.touchscreen.tap` on a touch profile; if it fails, the fix is in `audio.ts`'s
  wake. Files: `packages/core/tests/features/audio/audio.spec.ts`, `packages/core/src/features/audio/audio.ts`.
- F2, Important, to S6-1a's ground (critic A's addendum, 03:17Z): `pnpm knip` fails at e72d2ea with "Unused exported
  types: TrackNow" at `packages/shell/src/features/start/api.ts:14`; round 1's "lint clean" was oxlint and the
  formatter only. The lead's call: `start/api.ts` stays S6-1a's (the spec's ownership rule). If S6-1c's own files
  come to read `TrackNow`, knip passes with no edit there; otherwise S6-1a's thread changes `api.ts`, not S6-1c.
  Every later critic runs `pnpm knip` with lint.
- N1, Nit: one browser line where the same sound twice in a frame counts as one (criterion 6 seen in a browser).
- F3, to S6-1b, from the owner's loudness note (03:22 UTC, the bar above): the fade is equal-power.
- Notes, no change asked: `state()` settles ended fades when read; `resume` keeps the place at the start of the
  fade-out (criterion 3's test reads it so).

### Round 1, the fixes judged: critic A at 6035240 (2026-12-09T03:36Z). G1 to G6 all MEET THE BAR.

Fix commits 06f1459, 7953c27 (F2, by S6-1a's thread) and 8e03c51. Ran: `bun test --isolate packages/core
packages/shell` 490 pass; `pnpm knip` clean; core's `audio.spec.ts` on `small-phone` 14 of 14. CI run 48221575142
(pull request #177) on 6035240 is success, read from GitHub by the critic and by the lead; its log has all 14
`[tablet]` cases of `audio.spec.ts` passing on WebKit, the touch wake and the twice-in-a-frame case among them, with
no retry. Each fix was broken in a scratch copy and seen to fail: the wake back to once (the touch case timed out);
a straight-line level in the director (5 tests failed, the power one at 0.876); straight ramps in the adapter
(criterion 8's power at 0.50).

Left as notes (neither blocks; the first goes to round 2 if S6-1b has room, `director.ts` only):
- A change asked mid-fade still dips: the squares sum to about 0.60 to 0.65 for a moment (worked out by the critic
  from `fadeLevel`, not measured in a browser). The bar's own check, a plain change read at 0.75 s, passes.
- `createAudio`'s wake listeners on the window are never removed; one per page today.

S6-1d reported at 6035240 (coordinator, 03:32Z): `play` 650 of 650, `touch` 439 of 450; one helper of
`inputs.spec.ts` changed (WebKit's `pointercancel` names the pointer). Critic C judges G9 to G12.

### Round 1, judge: critic C at 6035240 (2026-12-09T03:41Z; full report and shots in the project files, `audits-step-6-touch/critic-c-round-1.md`)

Ran: lint, knip, typecheck clean; `bun test` 920 pass; budgets inside; `touch-forgiving`, `inputs` and 2d's
`run.spec` on `small-phone` and `computer`, 28 pass; `tablet` read from ci 48221575142 (success).

| Piece | Verdict | Evidence |
|---|---|---|
| G9 | MEETS THE BAR | the tie and the ring, each broken, fail their tests; journey 13 on three profiles |
| G10 | NOT YET | with `preventDefault()` taken out of `TouchControls`, journeys 13 and 14 still pass: nothing checks that the finger is not also the picture finger (broken, the square walks from (40,170) to (80,150)) |
| G11 | NOT YET | Run sits flush on the bottom edge at 667 by 375 and 640 by 360, Jump flush on the right edge at 360 by 640; boards 2 to 4 draw 17 to 26 px of room |
| G12 | MEETS THE BAR | journey 16 and `run.spec:86` each fail when their fix is broken |

The changed `inputs.spec.ts` helper is not loosened (a real `pointercancel` carries its `pointerId`; the assertion is
as it was).

Sent back to S6-1d (round 1's fixes; critic C judges them):
- C1, Important, criteria 13 and 14 ("not also read as the game's picture finger"): the check is missing. In
  `touch-forgiving.spec.ts`, hold the floating stick still for about 10 ticks and read the square's place unchanged;
  the same for a near miss that lands on the picture. Files: `touch-forgiving.spec.ts` only.
- C2, Important, the mockup (boards 2 to 4): the starting places keep room from the box's edges. `firstPlaces` in
  `layout.ts`, an edge-gap case in `layout.test.ts` and in journey 15 (at least 8 px, as between controls), with Jump
  and Run still clear of the editor's panel; a kept layout is still not moved.
- C3, Important, criterion 16 ("or the page loses focus") and 13: `blur` is heard with capture on the window, so any
  element losing focus lets go of a near-miss or floating finger. Let go only when the window itself loses focus, with
  a case that a control inside the page losing focus keeps the hold. Files: `TouchControls.svelte` (and
  `play/session.ts` if it has the same listener), `touch-forgiving.spec.ts`.
- C4, Important, criterion 13's "never" clauses have no check: a journey case each for the layout editor open and
  for a finger that lands on the pause button beside a control's ring. Files: `touch-forgiving.spec.ts`.
- Nit: the "drawn beats a ring" unit case cannot fail by its geometry; give it one that can.
- (C1 to C4 and the nit went to S6-1d at 03:42Z.)
- Told to the coordinator: a hook refused `git checkout` in the critic's scratch worktree under `/tmp` (hookError);
  the critic put the files back by hand. Reported, not worked around.

### Round 1, judge: critic B at a208886 (S6-1c's code 9528a82; 2026-12-09T03:49Z; full report in the project files, `audits/step-6-critic-b-round-1.md`)

Ran: lint, typecheck, 922 unit tests, knip, budgets clean (`access` 367 of 450, `sound` 115 of 200); the sound,
access, page, cues and top-bar journeys on Chromium (18 pass, 2 fail on the 212 px case, which is S6-1e's);
`tablet` read from ci 48222891176.

| Piece | Verdict | Evidence |
|---|---|---|
| G7 | NOT YET | the curve meets the owner's numbers (0 at 0, 0.1 at 50, 1 at 100, 2 dB for each step of 5, off play 10.5 dB down), but no check reads the Effects bus off 100: a straight-line Effects bus passed every test |
| G8 | MEETS THE BAR on what ran | `tablet` in CI passed criteria 8 (with hidden mid-fade), 5, the bytes and the slider; criterion 11 on WebKit has not run (its piece was cancelled when the 212 px case failed), nor the computer edge cases in CI (they pass in the container) |
| G17 | MEETS THE BAR for S6-1c | the architecture test passes with `access` importing `sound` (downward); the rows are there |

Sent back to S6-1c (round 1's fixes; critic B judges them):
- B1, Important, the owner's loudness note (all four sliders on the curve): `sound.test.ts`'s settings have Effects
  below 100 and the case reads `loudness(60)`. Files: `packages/shell/tests/features/sound/sound.test.ts`.
- B2, Important (a check too loose to fail: off play at 0.27 passed three tests): the gain reads use four digits, in
  `sound.test.ts`, `access.spec.ts` and `page.spec.ts`.
- B3, Nit: two comments give the wrong decibels (`sound.spec.ts:148`, `page.spec.ts:297`: 60 is 16 dB down, 70 is 12).
- B4, Important (`REVIEW.md`, Reaches): the pull request's Reaches names `access/access.ts`, `cues.spec.ts` and
  `access.spec.ts`.
- Owed by the judge, not a builder: board 1 was not shot this round. Critic B shoots the Sound screen at the three
  sizes and the short box and sets it beside board 1 when it judges the fixes, after S6-1e's short-box fix is in; and
  reads criterion 11 on WebKit from the first CI run that reaches it. G8 is not closed until both are read.

### Round 1, the fixes judged: critic B at 20b1ffa and pull request #177's body (2026-12-09T03:54Z). B1 to B4 fixed.

In a plain file copy: Effects made straight-line fails `sound.test` 3 of 5; off play at 0.29 (which passed before)
now fails `sound.test`, `access.spec` criterion 4, `page.spec` criterion 8 and two `sound.spec` cases. On 20b1ffa the
same cases with touch and pad on `small-phone` and `computer`: 11 pass, 1 skipped; lint clean. The comments are
right; Reaches names `access/access.ts`, `cues.spec` and `access.spec`. G7 MEETS THE BAR but for the board 1 shots;
those, G8's criterion 11 on WebKit and the four-digit reads on WebKit wait for S6-1e's short-box fix and a whole CI
run.

### Round 2, judge: critic B at 9720fe5, ci 48229682853 (success) (2026-12-09T04:56Z; report `audits/step-6-critic-b-round-2.md`, shots in `audits-step-6-sound-critic-b/`, both in the project files)

| Piece | Verdict | Evidence |
|---|---|---|
| G7 | MEETS THE BAR, with one gap against board 1 | four-digit gain reads pass on `tablet` (WebKit) and `computer`; shots at the three sizes and the 640 by 212 box, English and Spanish: board 1's order, no label cut, rows 44 px or more, the short box shows Everything whole with Back in view. Gap: on the computer 19 px of "Mute all sound" sits under the scroll fade (the list ends at y 624, Mute at 643); board 1 draws all five rows whole |
| G8 | NOT YET | the shell's criterion 11 journey runs nowhere: `sound.spec.ts:440` skips when `sound().time > 0`, and headless WebKit and Chromium both let sound play before a press; skipped on all three profiles. The pull request's "it runs on WebKit in CI" is wrong. Core's criterion 11 does pass on WebKit. Both edge cases ran and passed on `computer` and `tablet` |

Sent back (round 2's fixes):
- B5, Important, criterion 11, to S6-1c: `sound.spec.ts` suspends each new `AudioContext` as it is made (an init
  script), so the shell's own first press has to wake it; the skip goes; the pull request's body is put right.
  Files: `packages/shell/tests/journeys/sound.spec.ts`, the body of #177. Critic B judges it.
- B6, Important, the mockup (board 1), to S6-1e: at 1280 by 720, Normal text, all five rows of the Sound screen
  show whole with Back, no row under the fade, with a line in the journey that measures it. Files:
  `screens/Screen.svelte` and the journey that measures the Sound screen (S6-1c adds the line if it is in
  `sound.spec.ts`). `look` has no line of room. Critic B judges it.

### Round 1, the fixes judged: critic C at 9720fe5 (fixes 11f57d5 and 1ac0c65; 2026-12-09T04:59Z; report `audits-step-6-touch/critic-c-round-2.md` in the project files). C1 to C4 and the nit fixed.

Ran: lint, knip, typecheck clean; `bun test` 929 pass; budgets inside (`touch` 442 of 450, `play` 650 of 650);
`touch-forgiving`, `touch-editor` and 2d's `run.spec` on `small-phone` and `computer`, 15 pass; on `tablet` (ci
48229682853) journeys 13, 14, 15, 16 and "13, never", `touch-editor` and `inputs` pass. Each fix, broken, fails its
check. 1ac0c65 is not a loosened check. G9, G10, G11 and G12 MEET THE BAR at the device matrix's sizes (edges 28 to
127 px at five boxes; the sideways shot matches board 3).

For the owner's walk: on an iPad a tap just under Jump in the editor picks Jump by WebKit's own tap adjustment, not
by the shell's near miss.

Sent back, round 2 (the lead's call, taken):
- C5, Important (`REVIEW.md`: no two controls overlap; the 212 px box lesson; the example of S6-2 is played there with
  the floating stick), to S6-1d: in a 640 by 212 box Run is 0 px and the stick 1 px from an edge at Normal size, and
  Jump touches the pause button at the biggest size (measured in a 640 by 212 viewport, not the Examples page).
  `firstPlaces` keeps 8 px from every edge and from the pause button there too. Files: `touch-controls/layout.ts`,
  `layout.test.ts` (a 640 by 212 row at each size level). Critic C judges it.

### Round 1, judge: critic D at 9720fe5, ci 48229682853 (2026-12-09T05:07Z; report `audits/step-6-critic-d-round-1.md`, shots in `audits-step-6-small-screens/`, both in the project files)

Ran: lint, knip, typecheck clean; `bun test` 927 pass (2 fail only because the scratch copy has no `.git`); budgets
`look` 550 of 550, `pieces` 1208 of 1210, `screens` 850 of 850; `small-screens.spec` 28 of 28 on `small-phone` and
`computer`, all 14 cases green on `tablet` in CI; the critic's own copy with 18 and E2 in Spanish and 18 at five
sizes: 16 of 16.

| Piece | Verdict | Evidence |
|---|---|---|
| G13 | MEETS THE BAR | the pop-ups' place taken out: all six cases of 18 fail; board 4 matches |
| G14 | MEETS THE BAR | the word back to "paused": 19 fails |
| G15 | MEETS THE BAR | pairs off: 20 fails sideways and in the short box, both languages, and both arrow cases; board 5 matches |
| G16 | NOT YET | only the source path is tested: the tools test knows the library by its id; a game from npm gets the shell's `dist` chunks, known only by `code.startsWith(debugLicence)`, and with that branch removed every test stays green while the built chunks lose the line |

Sent back to S6-1e (round 1's fix; critic D judges it):
- D1, Important, criterion 21: a check that fails on the npm path: a case that builds the template game against the
  shell's `dist/`, or a unit case for `keepDebugLicence` with a module that starts with the line and has no
  `jsimgui` id. Files: `packages/tools/tests/features/commands/debug-licence.test.ts` (and
  `tools/tests/lib/built-game.ts`), or a new `packages/shell/tests/features/debug/licence.test.ts`.
- Nits: journeys 18 and E2 run in English only (they pass in Spanish in the critic's copy); a lone last button on
  the win screen sits left; the pop-ups measure every frame; the licence line shifts the first line's source-map
  columns. Named, not loosened: the `verify` skill's line changed outside the file list.
- For the design round (SE-2): in the 212 px box with the slow notice up, pause shows Resume and half a faded row.
- Round 2's fixes pushed (coordinator, 05:26Z): B5 9d0e5a9, C5 49b7738, B6 with D1 and the nit bb7218c; head
  ba3c1a8 after a format commit. No budget raised.
- `screens` is 850 of 850, so B6 has no line of room in `Screen.svelte`: it fits inside the lines there, or the
  budget is raised under the owner's 04:55 word and listed above.

### Round 2, the fix judged: critic C on C5 (49b7738) at ba3c1a8 (2026-12-09T05:34Z; report `audits-step-6-touch/critic-c-round-3.md` in the project files). G11 NOT YET.

In the container at ba3c1a8: lint, knip, typecheck clean; 933 tests pass; the touch journeys pass on `small-phone`
and `computer`; `touch` 449 of 450. CI: no whole green run on the head. ci 48236176297 (ba3c1a8) was cancelled by a
newer push; ci 48236445021 (0e1d041, ba3c1a8 with `main`'s notes merged) FAILED at browser 2 of 10, `[computer]
shell.spec.ts:5`, the heading "Leave the game?" not found (line 25); seven pieces were cancelled, so `tablet` has not
run C5. That failure is outside touch and near the open flake `flaky/2026-12-09-shell-journey-lose-leave.md`.

Finding (Important): the short set of places is picked by `matchMedia(max-height: 260px)`, which reads the page's
height. On a real example the 212 px game box sits under the shell's top bar of about 52 px, so the page is about
263 px and the query is false: with the top bar, a page of 640 by 263 gives a box of 640 by 211 with the stick, Jump
and Run 1, 30 and 0 px from the edge. Journey 15 and the unit rows measure a 640 by 212 viewport, so they miss it.

Sent back, round 3, the last (critic C judges it):
- C6, Important, to S6-1d: the places are chosen from the touch box's own size, never the page's; journey 15
  measures with the top bar on, at a page whose game box is 212 px tall. Files: `touch-controls/state.ts` or
  `TouchControls.svelte`, `layout.ts` if needed, `touch-forgiving.spec.ts`. The budget: see the approvals list.
- To the coordinator: the red `shell.spec.ts:5` on 0e1d041 is recorded and fixed as a flake by the flake-fixer's
  thread (`build`), never rerun; the next push's run is the one that counts.

### Round 2, the fix judged: critic D on D1 at ba3c1a8 (2026-12-09T05:35Z). G16 MEETS THE BAR on its own checks.

In a plain copy of fdc6ed3: `licence.test`, `debug-licence.test` and `build.test`, 10 pass; with the
`startsWith(debugLicence)` branch out, the npm case fails (round 1's gap is now caught); with the `/*!` guard out, the
twice case fails. `small-screens.spec` 40 of 40 on `small-phone` and `computer`, journeys 18 and E2 now in English and
Spanish (B6's nine cases are in that file too). CI is not green at the head: see critic C's entry (log: job
148072827196). The same test passed on 9720fe5 and 5 times of 5 in the critic's copy.

The lead's call on the red test (it changes the line above): it is not handed off as someone else's flake. `choose()`
walks a screen's buttons with ArrowDown and Enter, and step 6 changed that very path (`Screen.svelte`,
`Shell.svelte`: the pairs, `alongRow`, B6's gaps). So:
- E1, Important until shown otherwise, to S6-1e: find why "Leave the game?" did not show after Main menu on pause in
  job 148072827196 (read its trace and shots; run `shell.spec.ts:5` 20 times on `computer`). If step 6's arrows or
  focus can race it, fix it in `Screen.svelte` or `Shell.svelte` with a case that fails without the fix. If not, it
  gets its own file in `docs/superpowers/flaky/` with its `Cause:` line. Never a rerun to get green.

### Round 2, the fixes judged: critic B on B5 and B6 at ba3c1a8 (2026-12-09T05:40Z; report `audits/step-6-critic-b-round-3.md` in the project files). G7 and G8 MEET THE BAR on the code; a whole green run is still owed.

B5 fixed: the shell's criterion 11 runs on every profile and passed on `tablet` (WebKit) in ci 48236445021, piece 2;
two breaks in a plain copy each fail it (effects let through before the press; no wake on a press). B6 fixed: with
the three new classes out, "9 (B6)" in English and Spanish and `sound.spec`'s 1280 case fail on the Mute row. Its
size range also covers the upright and sideways small phone, so every screen there is tighter.

On the red test, measured by critic B: `shell.spec.ts:5` repeated 5 times on `computer` failed 3 of 5 at ba3c1a8 and
1 of 5 with `Screen.svelte` put back to 9720fe5. When it fails the page is already on the menu, with no "Leave the
game?" question seen. So the race was there before round 2 and B6 made it more likely. E1 stands, with this added
for S6-1e: look for one Enter answering both Main menu and the question that follows (the fixture's `choose()` in
`tests/lib/fixture.ts` and how a question takes its first focus), on slow frames.

- D2, Important (`build`: a change does not quietly loosen its own check), to S6-1e: journey 18 now closes the
  notice by `.locator('.close')`, which drops the check that the button has a name. Close it by its name again.
  Files: `small-screens.spec.ts`. Critic D judges it.
- From the coordinator (05:46Z): `menus.spec.ts:348` (a stick held while pausing, `tablet`) failed alone on #177 at
  f93557b, the reopened case of the 2026-12-08 flaky record. Its test fix is with S6-1d beside C6; critic C reads
  that it is a fix of the cause with the record updated, not a looser check.

### Round 3 (touch) and the closing reads at 619e38b, ci 48239275894 (success, whole: all 10 browser pieces, browser-all, gate)

- Critic B (05:59Z; `audits/step-6-critic-b-round-3.md`): G7, G8 and G17 MEET THE BAR. Nothing after ba3c1a8
  touches sound's files; every `sound.spec` case passed on `small-phone`, `tablet` (WebKit) and `computer`,
  criterion 11 included; "9 (B6)" passed in English and Spanish on all three; 7d817f1 closes the notice by its name
  again (D2).
- Critic C (06:01Z; `audits-step-6-touch/critic-c-round-4.md`): C6 (10430f1) fixed; G9 to G12 MEET THE BAR. In an
  example's frame with the top bar, a page of 640 by 263 gives a box of 211 px and the stick, Jump and Run 37, 30 and
  30 px from the edge (they were 1, 30, 0); boxes of 238 and 260 px and a page 568 wide keep 8 px or more from the
  edges, each other and pause. Fed the page's height again, journey 15 fails in its framed 212 px box. `touch` 457
  of 460. Note, no change asked: in a short box the controls show their sideways places for one frame, then move
  once (for the design round).
- Critic D (06:01Z): E1 and D2 fixed; G13 to G16 MEET THE BAR. E1's cause is shown by a run: `newGame()` sets
  `playSaved` and only a step clears it, so a pause taken at tick 0 leaves with no question; the test paused before
  any step on slow frames. A test race, not step 6's and not a product fault: the test now waits for a tick, and
  the flaky record has its `Cause:` and `Closed:` lines. D2: with the close button's name fixed to English, the
  Spanish case of 18 fails. Still open, a nit: the lone last button on the win screen sits left.

## Result for S6-1 (Framework), 2026-12-09T06:02Z

**The bar is reached: G1 to G17 all MEET THE BAR at 619e38b**, on ci 48239275894 (success, every job, read from
GitHub by the three critics and by the lead), within 3 rounds (touch used all three; sound and small screens two).
Every fix was judged by the critic that found it. What is left, none blocking:

- Notes for the design round (SE-2): Mute's row and the fade on the computer are fixed, but the tighter spacing of
  B6 reaches the small phone's screens too; the pause screen in the 212 px box with the slow notice shows Resume and
  half a faded row; the controls move once after the first frame in a short box; the lone last button on the win
  screen sits left.
- Notes on sound: a second change of track asked mid-fade dips for a moment (about 0.6, worked out, not measured);
  the wake listeners are never removed.
- For the owner's walk (SE-4): what only ears and a real iPad can judge (the fade heard, a burst of stars, the
  slider's steps heard as even, the silent switch, a real thumb) is "assumed to pass, not tested" until then; an
  iPad's own tap adjustment picks Jump just under it in the editor.
- To show the owner: the `touch` budget raise above (450 to 460), and the `pieces` raise they chose on a card
  (1200 to 1210).
- Next: the one review of #177 (Fable 5.2, medium) at the head; then S6-2 (G18) and S6-3 (G19), each with its critic.

## After #177 (the verdicts below reached the lead through the coordinator and the critics' threads)

- #177: the review's "baaba9f FAIL: 2 important" (both in documents) became "1eed291 PASS"; merged as 46812cb
  (07:39 UTC, the coordinator's word).
- G18, the example (Examples #75). Round 1, "064516f FAIL": the example's own pointer pull fought the floating
  stick (Important). Added by the lead from the critic's note, against board 6: the chip reads "♫ Garden", the stars
  are yellow star shapes, the square is white. Round 2, "9d9b6cc PASS": touch fixed, board 6 matches, the fade
  equal-power. Reviewed ("5c27476 PASS") and merged as a0ccc7a (09:16 UTC). Notes placed: `tune` kept beside `room`
  in the store (a nit for the review); a queue row for step 7, "a HUD chip's icon is read by its name"; a queue row
  for the next touch-controls step, "the first touch after a key press is spent switching device, so a floating
  stick only comes on the second touch" (also a note for the iPad walk).
- E2, found on the real example by critic D (640 by 360, the 212 px box): with the slow-device notice up, the
  screens' padding squeezed the menu so its one button showed 33 of 44 px and the list scrolled; criterion 18's
  measure passed only because the list clipped the button, and criterion 20 was measured with the notice closed.
  Round 3 for small screens, Framework #186: in the short box the notice moves beside the screen as a narrow column.
  Critic D: MEETS THE BAR at 5c6a4ae (ci 48266189271 success; the rule switched off fails both languages; shots
  before and after in the project files, `step-6-e2/`). **The review then failed it: "5c6a4ae FAIL: 1 important"**:
  at Bigger text the column is 13 to 48 px wide with its close button cut off, and it breaks in Spanish at a box 600
  to 620 px wide. The fix asked: go beside only when the column fits, else keep the bottom place. **Open at the time
  of writing**; critic D judges the fix at every text size, with the dyslexia-friendly letters, in both languages
  and at box widths 568 to 667 before the reviewer's recheck. The critic's miss is a lesson for the retrospective:
  the critic's brief names the three sizes and the short box but not the text sizes.
- G19, the Site row (Site #170). Round 1, "2eb6be3 PASS". Notes placed: `titlesIn` misses tests that are not
  `async` and parked `test.fixme` / `test.skip` (fixed in #170's fix round, the same one file); the example's top
  bar cuts "Music and soun…" mid-word in a 340 px frame (the design round judges it first; by `REVIEW.md` a word
  broken mid-word is a cut word).

More approvals taken while the owner sleeps (they join the list above):
- 2026-12-09T09:00Z: the shell's `pieces` budget went from 1210 to 1226 for E2 (#186).
- 2026-12-09T09:05Z: a new look the owner has not seen, the notice as a narrow side column in the short box (#186),
  its words 11.9 px against 17 px elsewhere; before and after shots in `step-6-e2/` go on the screens page.

Kept, 2026-12-09T18:17Z, Owner, 2026-12-09 18:17 UTC: "Approved for all": `touch` 460, `pieces` 1228 (1226 here, 2 more in review),
#177's changed pictures and its `verify` line are the owner's own now. The narrow side column (09:05Z) is not kept:
the owner chose a modal at 17:10 UTC (rows 6-p and 6-x).

## Result for the slice's build, 2026-12-09T09:31Z

G1 to G19 each met the bar inside 3 rounds, every fix judged by the critic that found it: G1 to G17 at 619e38b
(merged in #177), G18 at 9d9b6cc (merged in Examples #75), G19 at 2eb6be3 (Site #170, in review). Not closed: #186
(E2), which the Gauntlet's critic passed and the review failed; it must merge before the walk and the design round
begin. The bar itself, the plan's checks and the mockup, is the owner's (D3); what only ears and a real iPad can
judge waits for the owner's walk and is "assumed to pass, not tested" until then.
