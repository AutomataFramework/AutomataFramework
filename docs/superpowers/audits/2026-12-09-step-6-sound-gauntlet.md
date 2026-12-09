# Step 6 Sound: the Gauntlet

- Task: lead the Gauntlet for step 6 (Sound); read-only on code, this file is the lead's only file.
- Last commit: 2fd9a34 (2026-12-09T03:03Z), merged with a330b33 as e1768fa.
- Next step: critic C's verdict on G9 to G12; critic B when S6-1c reports; critic D when S6-1e reports.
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
ends when the owner next writes. It lowers no lane and removes no check, review or hook. Each use by the Gauntlet is a
dated line here:

- (none yet)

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

(one entry per round and piece: the commit, the critic's verdict, the biggest gap, who fixes it, the judged fix)
