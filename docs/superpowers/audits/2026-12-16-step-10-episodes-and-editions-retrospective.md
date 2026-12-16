# Step 10 Episodes and editions: retrospective (slice-end row 10-r)

- Current task: 10-r (unit SE-5, criterion 11), the retrospective of step 10, a fresh thread (Opus 5.5, medium) that
  built nothing in the slice; this file, row 10-r, its `history.md` lines and one rule change for the owner.
- Last commit: written on branch `claude/project-thread-3n22mf` from Framework `main` 6fe6b5d (#234's merge); thread
  start 2026-12-16 08:47 UTC.
- Next step: none of this thread's. The design round's fixes (Framework fix A, Examples #91), its last look, the walk's
  rerun of what they touch, 10-s and 10-o are the wrap-up thread's.
- Open decisions: one owner card, the rule change below (an Examples `REVIEW.md` line).

Kept light, as steps 8 and 9 were. Read: the spec `specs/2026-12-16-step-10-episodes-and-editions-design.md` (SE-5,
criterion 11), the two critics' audits and rechecks (`2026-12-16-step-10-core-saves-critic*.md`,
`2026-12-16-step-10-damaged-save-card-critic*.md`), #234's review and its three rechecks
(`2026-12-16-step-10-episodes-and-editions-1-implementation-audit.md`), Examples #90's review
(`2026-12-16-one-more-episode-example-1-implementation-audit.md` in Examples), Site #179's review
(`2026-12-16-site-one-more-episode-row-1-implementation-audit.md` in Site), the walk (cf78c14 on
`claude/project-thread-igu7sc`, "6fe6b5d PASS", 191 steps), the design round (1b598b0 on
`claude/project-thread-72y4s2`, "6fe6b5d FAIL: 3 important"), `REVIEW.md` in Framework and Examples, `history.md`
Lessons and owner-rules.md. Times are read from GitHub (pull request created and merged) and the audits' own lines.
Graphify (Framework) is indexed at de83a0f, before step 10: `graphify_tests_for` on
`packages/shell/src/features/screens/Screen.svelte` links no test to it (20 weak, co-named only), which matters to L1.

## The slice in one line

Spec #225 02:27 to 02:55 UTC 12-16 (one plan audit FAIL, then PASS). Build from the lead's start at 03:23 (the build thread's record, not GitHub) to #234's
merge at 06:41: **3 h 18**, against step 9's 2 h 13; 1 h 13 of it is #234's review (four rounds, 05:13 to 06:26).
Examples #90 07:04 to 07:46, Site #179 07:51 to 08:02. Walk "6fe6b5d PASS" (191 steps, 0 Important) at 08:46; design
round 3 Importants at 08:22, fixes in flight (Framework fix A, Examples #91 opened 08:39). No flake cost any run.

## Every loop the slice ran

| Loop | From, to (UTC) | Rounds and result | Evidence |
|---|---|---|---|
| Spec #225 | 02:14 to 02:55 | plan audit "77df028 FAIL" (2 Important), "c6f3eee PASS"; mockup approved 02:31; body patched after a push once, ready refused, re-pushed | `2026-12-16-step-10-episodes-and-editions-1-plan-audit.md`; #225 |
| S10-1 build, one builder | 03:23 to 04:09 (#234 opened) | core saves, ask-first and save-picture parts, damaged card, journeys | build thread |
| Critic: core saves | to ~04:50 | **2 rounds**: "468437a FAIL" (1 Important), "6c9f3ad PASS" | core saves critic audits |
| Critic: damaged card | to ~04:50 | **2 rounds**: "468437a FAIL" (I1 words unreadable in the 212 px box); "8d75997 FAIL" (I2, made by the I1 fix); stopped at the cap, I2 to row 10-cue | card critic audits |
| #234 review | 05:13 to 06:26 | "6836700 FAIL: 3" (I1 the 8em rule took the sign off Settings and Accessibility; I2 pictures gone sideways; I3 Reaches); "703be14 FAIL: 1" (I4 made by the I1 fix, red in CI only); "0a860e2 FAIL: 1" (I5, I1 open again, made by the I4 fix); "5fb20c4 PASS" scoped by the coordinator's call, I5 to row 10-cue | #234's audit |
| #234 merge | 06:26 to 06:41 | merge queue green, 6fe6b5d | #234 |
| S10-2 Examples #90 | 07:04 to 07:46 | "f733054 FAIL: 3" (keys dead after a click; one-star break loses the save; live file and piece 1 count); "2305fc6 PASS" | Examples audit |
| S10-3 Site #179 | 07:51 to 08:02 | "0b2a0b7 PASS", N1, P1, P2 (the frame cuts the pane) | Site audit |
| 10-w walk | 08:10 to 08:46 | 191 steps PASS, 2 nits (drawn stick on the small phone, Escape before "Click to try") | walk file |
| 10-d design round | to 08:22 | I1 stars under the HUD chips; I2 the finished screen's only button a sliver at Bigger 2; I3 the Site frame cuts the pane | design round file |
| Fixes A and B | 08:2x to now | Examples #91 (I1, I3 part 1) green, reviewer asked; Framework fix A building | wrap-up thread |

## What slowed step 10, and the cut

1. **One fix spread to screens the step does not own, and the review chased it three rounds (1 h 13).** The card
   critic's I1 fix (8d75997) dropped both fades from every list under 8em, in `Screen.svelte`, a shell-wide file that
   Graphify links no test to. The critic's recheck measured "Your saves" only. The review found the sign gone from
   Settings and Accessibility (I1); its fix, a 0.8em band, covered the damaged card's Spanish words (I4); its fix, a
   0.44em band, lay on the empty gap under two whole rows, so nothing changed on screen (I5). Each round judged a
   defect the previous fix made: step 9's L3, seen again. After the third FAIL the coordinator reassessed and, by its own
   call from the owner's 2-round cap on Gauntlet critique rounds (2026-12-09 14:03 UTC), held I5 in row 10-cue; it shipped as a known step back from
   `main`, with an owner card on the sign. Cut: step 9's lesson marked seen again, with a new DERIVED line (scope a fix
   to the screen of its finding; a shared file's fix measures every screen it reaches).
2. **The check for the sign read a CSS value, not the screen.** "10-cue" asserted `--fade` 0.8, then 0.44, and was
   green while 0 pixels changed (I5). The build skill's "a check is a test that fails by itself" covers it in words;
   it was missed twice. Cut: new `history.md` lesson L2.
3. **A fit measured 6 px from its limit passed locally and failed in CI.** The damaged card's Spanish words measured
   97 px in the builder's and the reviewer's containers and 102 px in CI's small-phone piece, against a 103 px list
   (I4). Cut: new `history.md` lesson L3.
4. **The Examples review did not measure the example's own screens in the 212 px box at Bigger text 2.** It measured
   the pane's boxes at four sizes and in Spanish, at Normal text. The design round then found the stars under the HUD
   chips (I1) and the finished screen's only button a sliver (I2), both at Bigger text 2 with the letters. Framework's
   `REVIEW.md` holds that list for shell screens; Examples' `REVIEW.md` holds no lesson at all. Cut: the rule change.
5. **The spec left out a held row already folded into its step.** The owner folded the Site's "Small phone: the
   examples frame" into step 10 on 2026-12-08 20:53 UTC (Site `owner-rules.md`; Framework rows 6-x and 7-dp point at
   it); go-live has since moved to after 10a to 10c, and step 10's spec named no frame row at all, neither a unit nor
   "not in this step". So it came back as the Site review's P2 and the design round's I3, after every merge; the
   03:21 UTC 12-16 card only restated the fold. Cut: new `history.md` lesson L4.
6. **Not slow, and kept:** the 2-round cap held for both critics (step 9's L4 worked); #234 opened 46 minutes after
   the lead started; S10-2 and S10-3 merged in 42 and 11 minutes; the walk found no Important; the pin was read against
   npm's `preview` tag by the walk and the design round, as step 6's lesson asks.

## Lessons and their homes

| # | Lesson | Home |
|---|---|---|
| L1 | A fix in a shell-wide file reached Settings and Accessibility; three review rounds each judged the last fix's defect | step 9's fix lesson in `history.md`, SEEN AGAIN with a new DERIVED line |
| L2 | A check of a CSS value stayed green while nothing changed on screen | new `history.md` lesson |
| L3 | Font metrics differ between containers; a fit within a few px is decided by CI | new `history.md` lesson |
| L4 | The spec did not take a held row already folded into its step (the Site frame, 12-08) | new `history.md` lesson (the plan's brief) |
| L5 | The Examples reviewer has no short-box lesson | the rule change (Examples `REVIEW.md` Lessons), the owner's card |
| L6 | #225's body was patched after a push, so ready was refused until a re-push | step 9's body-edit lesson; already in every builder's brief; nothing new |

## The reviewer tested on what got past it

Replayed by reading each audit's own "What ran" against the evidence, as in steps 5 to 9.

| Miss | Found | What the prompt held | Gap | Now |
|---|---|---|---|---|
| Stars under the HUD chips (design I1) | the walk (note 3) and the design round | Examples #90 review: criterion 9, the mockup, Examples `REVIEW.md` | measured the pane, never the stars against the chips, and never at Bigger text 2; Examples `REVIEW.md` names no short-box looks | #91 moves the spots, case `stars-clear-of-hud`; rule change |
| The finished screen's only button a sliver at Bigger 2 (design I2) | the design round | Examples #90 review as above; S10-1's critics and review measured the saves screens only | `next-episode.ts` is older than step 10 and no step 10 diff touched it; the example was the first real 212 px box it was shown in, and its review did not measure it at Bigger text 2 | fix A (one line, a small-screens case, pin bump); rule change |
| Escape in the pane before "Click to try" leaves focus on the page (walk nit 2) | the walk | Examples #90 review: keys alone | its I1 fix covered a pointer's press only; Escape before the game starts was not tried | wrap-up's Examples row |
| The drawn stick not straight on the small phone (walk nit 1) | the Examples review (note) and the walk | both noted it as older than step 10, in five examples | none: noted both times, not this step's | wrap-up's Examples row |
| The Site frame cuts the pane (design I3) | the Site review (P2) and the design round | the Site review sent it to the held row and the design round, as briefed | not a reviewer miss: folded into step 10 on 12-08, but the spec gave it no unit (L4) | #91 part 1; part 2 the held Site row, sketch first |

## Prune

- Framework `REVIEW.md` (60 of 60): its short-box line caught #234's I1 and I2 this step; nothing added, nothing dropped.
- Examples `REVIEW.md`: one Lessons line proposed (the rule change); nothing to drop.
- `history.md` Lessons: one marked seen again (L1), three added (L2, L3, L4). Read for a drop: the usage-limit lesson
  still carries the coordinator's restart in the same turn, which `CLAUDE.md`'s stand-in line does not, so it stays;
  the touch-press lesson stays until row 8-ft lands. None dropped.
- Tests: none found that no longer catch anything. "10-cue" checks a value, not the screen (L2); row 10-cue already
  says it must measure what is drawn, so it is rewritten there, not dropped here.
- Flaky records: no new one in step 10; I4 was a real failure, not a flake.
- Project memory: step 10's slice-end notes held the walk's result twice; merged into one entry.

## Rule change (one pull request, the owner's card)

**Examples `REVIEW.md`, one Lessons line.** An example's own screens and page code (`examples/*/*/main.ts`,
`pane.ts`, `screens/`, `content/`, or a pin bump) are measured in the example's 212 px box (640 by 360) and on the upright small
phone, at Normal and at Bigger text 2 with the dyslexia-friendly letters, in English and Spanish: everything the player
must reach or read is whole inside each box that clips it and clear of the HUD chips. Failure behind it: step 10's
design round I1 and I2, after Examples #90's review measured the pane at Normal only. It mirrors Framework
`REVIEW.md`'s short-box line. Lane 3 (`REVIEW.md`), so it waits for the owner's yes. The line is a repo difference
from the kit, so it also goes in Examples `.claude/kit/differences.json`; with both, Examples' `kit-match.test.ts` and
`rules-length.test.ts` pass (41 of 41; without the differences entry `kit-match` is red). Tested diff:
`/mnt/project-files/step-10-retro/examples-review-short-box-line.diff`.

## Queue rows

Framework `queue.md`: 10-r brought up to date. The walk's and the design round's leftovers are rowed by the wrap-up
thread (its docs pull requests), not here.
