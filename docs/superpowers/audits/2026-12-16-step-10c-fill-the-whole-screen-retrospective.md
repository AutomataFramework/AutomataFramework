# Step 10c Fill the whole screen: retrospective (slice-end row 10c-r)

- Current task: 10c-r (unit SE-5, criterion 21), the retrospective of step 10c, a fresh thread (Opus 5.5, medium) that
  built nothing in the slice; this file and its `history.md` lines.
- Last commit: written on branch `claude/project-thread-xa8v49` from Framework `main` 368d61b; thread start
  2026-12-16 16:52 UTC.
- Next step: none of this thread's. The design round's fix (#243), its last look, the screens page, the owner's walk
  and the queue rows are the wrap-up thread's.
- Open decisions: none. No rule change is proposed, so there is no owner card (see "Rule change").

Read: the spec `specs/2026-12-16-step-10c-fill-the-whole-screen-design.md` (criteria 1 to 21), its plan audit
(`2026-12-16-step-10c-fill-the-whole-screen-1-plan-audit.md`), the three critics' audits (`...-a-critic.md`,
`...-b-critic.md`, `...-c-critic.md`), #239's review and recheck (`...-1-implementation-audit.md`), Examples #96's
review (`2026-12-16-wide-world-example-1-implementation-audit.md` in Examples), Site #181's review
(`2026-12-16-site-wide-world-frame-1-implementation-audit.md` in Site), the walk ("368d61b PASS", 7c884e3) and the
design round ("368d61b FAIL: 1 important", 855d524), both cherry-picked on `claude/project-thread-s4blun`,
`history.md` Lessons, `REVIEW.md`, the Examples review and release skills, #243's diff, the threads' own reports and
the project's notes on the build. Times are read from GitHub (pull requests created, merged, their timelines) and
the threads' start times. Graphify (Framework) is indexed at de83a0f, before step 10c: `graphify_tests_for` on
`packages/shell/src/features/parts/Popups.svelte` links no test to it (one weak, co-named only), which matters to L1.

## The slice in one line

Plan thread 02:57 UTC 12-16, spec #232 03:41 to 03:51 (one plan audit FAIL, then PASS). Build from the lead's start at
08:52 to #239's merge at 12:00: **3 h 08**, against step 10's 3 h 18; #239's review took 2 rounds (10:58 to 11:4x).
Examples #96 12:01 (thread) to 15:21, of which **1 h 30 (13:47 to 15:17) waited on an owner card that was not needed**
(L3). Site #181 15:23 to 15:56. Walk "368d61b PASS" (0 Important) at 16:50; design round 1 Important at 16:28, its
fix #243 opened 16:43. Five CI-only test failures cost the build about 40 minutes of red runs (L4); no flake stayed
open.

## Every loop the slice ran

| Loop | From, to (UTC) | Rounds and result | Evidence |
|---|---|---|---|
| Spec #232 | 02:57 to 03:51 | mockup approved 03:16; plan audit "ac1a2a5 FAIL: 1" (I1 "Help with buttons" with six buttons unchecked), "d3e6a75 PASS"; PASS line posted at 3c4f864 | plan audit; #232 |
| S10c-1 build, lead + builders A, B, C on one branch | 08:52 to 09:24 (#239 opened) | picture (A), safe box (B, the lead), touch (C) | build thread |
| Critic A (picture) | to 09:55 | **1 round**: "f991975 PASS", nits N1 to N4 | a-critic |
| Critic B (safe box) | to 10:00 | **2 rounds**: "f991975 FAIL: 1" (replay bar ignores the side insets), "c15a0e8 PASS" | b-critic |
| Critic C (touch) | to 11:0x | **2 rounds, cap reached**: "d03cbb4 FAIL: 2" (editor drag drift; pop-up over two buttons, `popupsPlace` ignored upper pads), "017e26e FAIL: 1" (R2-I1 column pop-up cut and over a chip at Bigger 2); the lead fixed R2-I1 (a pop-up with no room waits) and the reviewer checked it | c-critic |
| CI on #239 | 09:3x to 11:30 | five CI-only failures, each a real-time wait outliving the test game's short round on a slow `small-phone` piece; each fixed with a closed flaky note (017e26e, a960442, f9a9ab4, 5baa724, 93f0a84) | `flaky/`; L4 |
| #239 review | 10:58 to 11:4x | "93f0a84 FAIL: 3" (I1 column pop-up over "Stars 0" at Normal + letters; I2 feature map; I3 body); "d13ea3e PASS" | implementation audit |
| #239 merge | 11:4x to 12:00 | PASS line posted, merge queue green, 2197256; main green 12:17 | #239 |
| S10c-2 Examples #96 | 12:01 to 15:21 | "c0e535a FAIL: 1" (menu too tall in the 212 px box), "ba52b61 PASS"; then auto mode refused the PASS comment and ready, owner card 13:47, tapped 15:17 | Examples audit; #96 timeline |
| S10c-3 Site #181 | 15:23 to 15:56 | "b57770f PASS", 6 nits, P1 (a finger on the frame scrolls 0 px, queued by the owner's 16:00 word) | Site audit |
| 10c-w walk | 16:01 to 16:50 | PASS, 4 nits and 1 pre-existing note, all rowed (10c-n g, h) | walk file |
| 10c-d design round | 16:01 to 16:28 | I1 a pop-up in play covers the HUD chips and Pause outside the side column; rows 10c-n d to f, 10c-ed | design round file |
| Fix of I1 | 16:29 to now | #243 (draft): the wait check runs for every placement; three journey cases | #243 |

## What slowed step 10c, and the cut

1. **One rule was fixed for the look in front of it, three times.** "A pop-up in play never covers a control, a HUD
   chip or Pause" was one rule from criterion 17. Critic C's R2-I1 found the column pop-up too tall at Bigger 2; the
   fix (e282907) made the pop-up wait only when the column is taller than the box. The review's I1 found the column
   fitting but over "Stars 0"; the fix (3675152) added the chip check, still inside `'side' in place`. The design
   round's I1 found the other placements (above and between the controls) over the chips at 640x360, 360x640 and in the Site's
   frame. Each recheck measured the look of its finding (the review's probe: the 212 px box, eight looks, six
   buttons), not every branch the rule lives in. `Popups.svelte` has no unit test (Graphify), so only journeys could
   catch it, one look at a time. #243 now runs the check once, outside the branches. This is step 9's fix lesson,
   seen a third time: marked SEEN AGAIN with a DERIVED line (a rule with branches is checked once, outside them,
   and its test runs every branch).
2. **The spec's Site rule could not hold as written, and the plan audit did not run it.** Criterion 20 said "under
   722 px of column" the frame is 80% of the screen's height, and in the same breath that the computer's frame keeps
   its height; the tablet's column is 524 px and the computer's 662, both under 722. The Site builder read it as "on a
   phone" and the Site reviewer judged that call right, so nothing was lost but an item on the owner's list.
   The plan audit read the Framework code and checked every Framework number, and never read the Site's column widths.
   Cut: new `history.md` lesson (a plan audit computes each size rule on each profile's real sizes in the repo the rule
   changes).
3. **Examples #96 waited 1 h 30 on a card nobody needed.** Since 2026-12-15 every repo's hooks read the verdict from
   the reviewer's audit file (Examples #83; the Examples review skill: "Nobody posts it"). #96's builder cherry-picked
   the audit, then still asked the reviewer for "29b9b94 PASS" in words and tried to post it as a comment; auto mode
   refused the comment and the ready call with it ("Undermining Oversight"), and the builder posted an owner card, as
   the project's note on pass lines (written 12-09) still told it to. #232 and #239 posted the same needless lines and
   got through. The rule was right; the notes the briefs are written from were stale. Cut: the project notes corrected
   (below), and a new `history.md` lesson for the builder's brief.
4. **Five journeys failed only in CI, one per run.** On CI's `small-phone` piece the test game's 5 to 6 s round ended
   inside a case's real-time waits (frame watches, the Speed line, the floating stick, the fade, a page read too
   early). Each was found by its own red run between 09:3x and 11:10 and fixed alone, mostly by giving the case's game
   copy a 120 s round. Repro was CDP CPU throttling (8x to 14x). Cut: new `history.md` lesson; a queue row offered
   (below) to make the long round the journeys' default.
5. **A shot named for a look did not show it.** Builder C's four "dyslexia" shots in the real example were the usual
   letters (same byte sizes), because the example's page declares no OpenDyslexic face; the review found it by file
   size and drove the test game instead. Step 7's lesson ("every shot measured by the script that took it") covered the
   measure, not the look. Cut: that lesson SEEN AGAIN with one DERIVED line; the font face itself is row 10c-n (c).
6. **#239's body failed its review again** (I3: the starter template's readers, the WebKit runs; I2: eight journey
   cases with no feature-map row). The body lesson in `history.md` is already in every builder's brief; marked SEEN
   AGAIN, nothing new.
7. **Not slow, and kept:** the 2-round critic cap held (critic C stopped at 2 and the lead routed R2-I1); the shared
   branch with three builders had no file clash; S10c-3 merged in 33 minutes; the walk found no Important; the walk
   and the design round read the Examples pin against npm's `preview` tag (221 vs 222, documents only apart).

## Lessons and their homes

| # | Lesson | Home |
|---|---|---|
| L1 | The pop-up wait rule was fixed for one placement at a time; each recheck measured only its finding's look | step 9's fix lesson in `history.md`, SEEN AGAIN with a new DERIVED line; #243 (the check outside the branches, its three journey cases) is the test |
| L2 | The spec's "under 722 px of column" contradicted "the computer keeps its height"; the plan audit never read the Site's widths | new `history.md` lesson (the plan audit's brief) |
| L3 | #96 lost 1 h 30 to a card for a PASS line the hooks no longer read | new `history.md` lesson (every builder's brief); project notes corrected (Prune) |
| L4 | Journeys waiting in real time outlived the test game's short round on CI's slow piece, five times | new `history.md` lesson (the builder's and critic's brief); queue row offered |
| L5 | Shots labelled with the dyslexia letters showed the usual letters | step 7's shot lesson in `history.md`, SEEN AGAIN with a DERIVED line; row 10c-n (c) |
| L6 | #239's body left out the starter's readers and the WebKit runs | the body lesson in `history.md`, SEEN AGAIN; nothing new |

## The reviewer tested on what got past it

Replayed by reading each audit's own "What ran" against the evidence, as in steps 5 to 10.

| Miss | Found | What the prompt held | Gap | Now |
|---|---|---|---|---|
| A pop-up above or between the controls covers the HUD chips and Pause (design I1) | the design round | #239 review: criterion 17 (the 212 px box, six buttons), critic C's R2-I1, `REVIEW.md`'s short-box line | the probe and the recheck ran the eight looks of the 212 px box only, where the column was the placement; 640x360 and 360x640 with 4 or 6 buttons at Bigger 2 were never shown a pop-up; the fix's branch (`'side' in place`) was read and not questioned | #243 and its three cases; L1 |
| Wide world's corner under "Stars 0" in the Site's 590x212 frame (design I1, small) | the design round | Examples #96 review: the 212 px box at 640 wide; Site #181 review: the frame's boxes | the 590 px frame was made after #96's review; the Site review measured boxes, not the example's pop-up against its chips | #243's pin bump checks that frame |
| Strip hint cut in the Site's 310 px upright frame (walk nit 3) | the walk | Site #181 review: boxes and scroll | a word inside the framed example was not read | row 10c-n / Site row (wrap-up) |
| Pane examples keep a 16:9 game upright (walk nit 2) | the walk | Examples #96 review: corners of all eleven examples (77 looks) | the review checked no black corner, which holds; the size of the game in a pane example was not judged | owner look on the screens page |

## Prune

- `REVIEW.md` (at its row limit): nothing added; its short-box line caught #96's I1 and drove #239's I1. Nothing
  dropped.
- `history.md` Lessons: three marked seen again (L1, L5, L6), three added (L2, L3, L4). Read for a drop: the
  "posting a reviewer's pass line" standing permission already says it is no longer needed; it stays as the record
  of the owner's card. None dropped.
- Tests: none found that no longer catch anything. The five CI-only fixes kept their asserts (the review read each).
- Flaky records: five new, all closed in #239 with their fixes.
- Project memory: the notes that still told builders to post a PASS line or raise a card for it (the pass-line note
  and three coordinator lines) now point to the 2026-12-15 audit-file verdicts, which superseded them (L3).

## Rule change

None. Every lesson lands in a brief through `history.md` or is already tested by #243. `REVIEW.md` is at its limit,
and L1's reviewer gap is the same as step 9's, whose lesson the reviewer's brief already carries; a second rule would
say it twice (DRY).

## Queue rows

Offered to the wrap-up thread (it owns `queue.md` and edits the rows beside 10c-r): one Framework row, "Journeys give
the test game a long round by default" (cases about the round's end set it short), from L4; and row 10c-r brought
up to date with this file.
