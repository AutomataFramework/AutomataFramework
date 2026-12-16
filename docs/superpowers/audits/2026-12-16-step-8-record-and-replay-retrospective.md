# Step 8 Record and replay: retrospective (slice-end row 8-r)

- Current task: 8-r, the retrospective of step 8 Record and replay, a fresh thread (Opus 5.5, medium) that built
  nothing in the slice; this file, its queue rows and its `history.md` lines, one lane 1 pull request.
- Last commit: written on branch `claude/project-thread-vc6bqb` from Framework `main` 226c948 (#218's merge); thread
  start 2026-12-16 00:19 UTC.
- Next step: none of this thread's. The design round's last look and the walk's rerun (both asked at 00:2x UTC), then
  8-s and 8-o, are the wrap-up thread's.
- Open decisions: none. No rule change is proposed (below), so no owner card.

Kept light, as the owner asked at 22:01 UTC 12-15. Read: the spec `specs/2026-12-09-step-8-record-and-replay-design.md`
(criteria and slice end), the Gauntlet file, #193's review (`2026-12-09-step-8-record-and-replay-1-implementation-
audit.md`), #218's review (`2026-12-16-step-8-slice-end-fixes-1-implementation-audit.md`), the walk (7d5f4c9 on
`claude/project-thread-qjblph`), the design round (1be1c00 on `claude/project-thread-poqbdm`), Examples #84's and #85's
reviews, Site #176's review, `REVIEW.md` and `history.md` Lessons. Times are read from GitHub (pull request created,
merged, timeline events) and `git log`. Graphify (Framework) is indexed at 226c948, this branch's base: current, unlike
step 7. It links unit tests to `debug.ts`, not the Playwright journeys, so journeys were found by search.

**The lead's two unpushed log entries** (`/mnt/project-files/step-8-gauntlet/lead-log-unpushed.diff`): nothing lands.
Its second hunk (the 20:24Z entry, #193's gate green at 4bd26b4) is already on `main` at the Gauntlet file's line 340,
and its first hunk (the header) is replaced by `main`'s newer header (#193 merged as a82c3c0); `git apply --check`
refuses it for that reason.

## The slice in one line

Spec merged 2026-12-09 07:06 UTC (#185). Build 14:10 to 20:24 UTC (five parts, one branch, 16 pieces plus G9b, every
one MEETS by round 2); #193's one review failed at 20:30 on four Importants, all in the body and tests, and #193 merged
at 21:06. Then a usage pause, 21:04 UTC 12-09 to 11:36 UTC 12-15 (the owner's). Examples #84 merged 22:13, Site #176
22:36 UTC 12-15. Walk 197 of 200 and design round 2 Importants; all four fixes merged by 00:18 UTC 12-16 (#85 23:55,
#218 00:18). Build start to #193's merge: 6 h 56.

## Every loop the slice ran

| Loop | From, to (UTC) | Rounds and result | Evidence |
|---|---|---|---|
| Gauntlet, S8-1 (#193) | 12-09 14:10 to 20:24 | G1-G5 MEET in round 1 (Nit 3 fixed); G6 dropped (owner 14:23, smooth drawing to 2D); G7, G10 round 1; G8, G9, G11-G14 round 2; G9b round 2 plus the lead's WebKit call, met at 19:28. Two "check that cannot fail" finds (G8 sounds, G9 ja/pt in English) | the Gauntlet file |
| Owner asks mid-build | 16:12 to 17:07 | hide/show UI, replaced by Save video and picture (criterion 11a), Mediabunny, placement A: one new piece (G9b), two rounds | Gauntlet 16:12 to 17:54 |
| #193 review | 20:25 to 21:06 | "4bd26b4 FAIL: 4 important" (I1 Reaches, I2 unnamed changed steps, I3 criterion sentences with no check, I4 stale body); no product fault; "786cbe5 PASS"; merged a82c3c0 | #193's audit |
| Pause | 12-09 21:04 to 12-15 11:36 | the owner's, for usage | Gauntlet last entry |
| Examples pin to preview 183/187 (#82) | 12-15 11:15 to 17:54 | review PASS 15:13; auto-merge on at 15:13, not queued until 17:52 (2 h 39 stuck) | #82's timeline |
| S8-2 Examples #84 | 21:32 to 22:13 | "80b4616 PASS", 6 nits (N1 the flag), "1d0dc6a PASS" | Examples audit |
| S8-3 Site #176 | 22:20 to 22:36 | "b9c62da PASS", 0 Important, 0 Nit | Site audit |
| 8-w walk | 22:50 to 23:27 | 200 steps, 197 PASS: "Close Esc" cut in the 212 px box; debug window by finger one tap late | walk file |
| 8-d design round | to 23:05 | "f8dbce7 FAIL: 2 important": the saved sign unwrapped (F1), the flag a block (F2) | design round file |
| Fixes #85, #218 | 23:20 to 00:18 | #85 "4d69e5c PASS"; #218 round 1 found one Important at 14ba852 (dyslexia letters at Bigger 2), "6989723 PASS" | the two audits |

## What slowed step 8, and the cut

1. **The usage pause (six days).** The owner's call. Nothing to cut.
2. **A stuck auto-merge held the example (2 h 39 on Examples #82, 15:13 to 17:52 UTC 12-15).** S8-2 needed the pin
   past #193; #82 sat with auto-merge on and was never queued, the same stuck case as Examples #69 and #70 on 12-08,
   whose fix (DELETE `ccr/auto_merge`, then PUT) is known. Step 8's own pull requests were queued within 8 minutes. Cut:
   a `history.md` lesson for whoever queues a merge (below).
3. **#193's review failed on the body alone (36 minutes, 20:30 to 21:06).** The third sighting of the shared-branch
   body lesson (#177, #190, #193). Cheap each time, so no hook: the lesson is marked seen again.
4. **Three fit-and-input slips got past the Gauntlet and the review (found 23:05 and 23:27, fixed by 00:18).** The
   cost was about an hour of slice end, which is what the walk and the design round are for. Two lessons below.
5. **Not slow, and kept:** five parts on one branch with no clash; the 2-round cap held (no piece went past round
   2); the owner's mid-build asks became one new piece, drawn first; the walk and the design round side by side, and
   both fixes built and reviewed in under an hour.

## Lessons and their homes

| # | Lesson | Home |
|---|---|---|
| L1 | A press on a touch profile was a mouse click twice in step 8: the replay's touch walk (G14-1, round 1) and the debug window's Speed line (walk FAIL 2). Chromium's `click` on a touch profile sends mouse events, and Dear ImGui reads a finger one frame late | `history.md` lesson (critic and builder briefs); queue row 8-ft (one finger-tap helper for journeys) |
| L2 | The "whole inside each box that clips it" measure missed a strip hint ("Close Esc") and a two-second sign (`.film-saved`). Step 7's critic-brief lesson (2026-12-09 20:16 UTC) came after step 8's critics were briefed (14:10); #218's own first look then missed dyslexia letters at Bigger 2 | step 7's `history.md` lesson, marked seen again; `REVIEW.md` already says it, no change |
| L3 | #193's body was not brought to the head before review (I1, I2, I4) | step 6's `history.md` lesson, marked seen again |
| L4 | A queued auto-merge can sit un-queued for hours; a second PUT does nothing | new `history.md` lesson |
| L5 | Each budget split under the owner's 14:23 UTC rule grows the total (`base` 800 to 1000, `pieces` 768 to 900, `banner` 575 to 620; #193 N7) | told here only; the owner's rule stands |

## The reviewer tested on what got past it

Replayed by reading each prompt against the evidence, as in steps 5 to 7.

| Miss | Found | What the prompt held | Gap | Now |
|---|---|---|---|---|
| "Close Esc" cut under the Next arrow at 640x360 (walk FAIL 1) | the walk | G10: `controls-banner.spec` by keys and pad; #193's reviewer: `REVIEW.md` short-box lesson | critic B measured the pad slide; the reviewer measured the replay bar in the box, not the strip's keyboard slide | #218's case (en, es, text 0 and 2) |
| Debug window: each finger tap acts at the previous spot (walk FAIL 2) | the walk | G13: `debug-window.spec` on `small-phone`; standing rule "touch first" | the drag was a finger, the Speed presses a mouse click | #218's finger case; L1 |
| `.film-saved` unwrapped: off a 360 phone in Spanish, over Save video in the box (design F1) | the design round | G9b critic: the MP4, sound, the strip while saving; reviewer: the short-box lesson | nobody shot the sign, which shows for two seconds after a save | #218's case (360x640 and 640x212, es, Bigger 2, both letters) |
| The flag a red block with an empty winning area (design F2) | #84's review as N1, the design round as Important | #84 review: the mockup's boards | judged a nit, since the mockup's look of the game was the owner's to see on the screens page | #85 (pole, a case that wins only where drawn) |

## Prune

- `REVIEW.md` (60 of 60): each lesson caught something this step (template and Reaches, #193 I1; changed check,
  #193 I2; short box, #218's I-1), but the held-key lesson saw nothing. Kept: the walk's held pad into the win card
  (seen on the way, pre-existing) is the same shape.
- `history.md` Lessons: two marked seen again (L2, L3), two added (L1, L4); none dropped.
- Tests: none found that no longer catch anything.
- Flaky records: 3 open in Framework (`2026-12-08-page-journey-loading-bar-tablet`, `2026-12-08-test-game-build-two-
  workers`, `2026-12-15-cold-browser-packages-slow-mirror`), under the cap of 5. The Examples star-saves flake gained
  a "Stars 2" sighting in #85's review (P1); the wrap-up thread owes that line in Examples.
- Project memory: step 8's three memory files point here for the story.

## No rule-change pull request

Every miss was caught by the slice's own checks and fixed within the hour, and the one repeat (L3) costs about half
an hour each time. A hook for L3 or L1 would add a check and a card for little gain, against the owner's ask for less
process. So none is proposed.

## Queue rows

Framework `queue.md`: 8-r brought up to date; 8-ft added (L1); 8-e added (the walk's and the design round's leftover
Framework nits, so they are not lost). The Examples nits (design N5, N6; #85 N2) are the wrap-up thread's, in Examples.
