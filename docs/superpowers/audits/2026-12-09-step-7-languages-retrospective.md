# Step 7 Languages: retrospective (slice-end row 7-r)

- Current task: 7-r, the retrospective of step 7 Languages, a fresh thread (Opus 5.5, medium, as Settings names) that
  built nothing in the slice; this file, its queue rows, its `history.md` lessons and its one rule-change pull request.
- Last commit: written on branch `claude/project-thread-cv7m7q` from Framework `main` 03d8861; thread start 2026-12-09
  20:06 UTC.
- Next step (2026-12-15): Framework #203's plan audit recheck (audit 1, ededd54: "7fff3bc FAIL: 1 important", rows
  5-o6 and 5-up widened), then its one review. The rest of step 7's slice end is tracked in `queue.md`, not here.
- Open decisions: none. The owner said "Yes, all three" to the rule changes (card, 2026-12-09 20:16 UTC).

Read: Framework `CLAUDE.md`, `owner-rules.md`, `staged-path` (Retrospective), `gauntlet`, `REVIEW.md`, `history.md`;
the spec `specs/2026-12-09-step-7-languages-design.md`; the Gauntlet file; #190's review (`2026-12-09-step-7-languages-
1-implementation-audit.md`); the focus-race audits 1 and 2 (#197, #198); the walk (`2026-12-09-step-7-languages-e2e-
walk.md`, draft #201 at e330d34); the design round (`2026-12-09-step-7-languages-design-round.md`, b71333d, carried on
#201 as 3936e32); #202's review round 1 (b372cc6 on `claude/project-thread-7qbofs`); Examples #79's review and Site
#172's verdict; the critics' reports and pictures under `/mnt/project-files/audits-step-7-*` and
`/mnt/project-files/step-7-slice-end/`. Times are read from GitHub (pull request created and merged, comment and run
times) and `git log`; a time that is the coordinator's record says so. Graphify: its Framework index is at 69c248d,
built 05:53 UTC, before step 7 (`graphify_find openLanguages` finds nothing), so code was read from the files.

## The slice in one line

Spec merged 05:39 UTC (#180, 16 minutes after it opened, every owner choice D1 to D8 answered before). The build
waited for step 6's retrospective pull request (#189, opened 11:04) and ran 11:06 to 14:57 (the Gauntlet's last
verdict, G6); #190 merged at 15:55, the example (Examples #79) at 17:27 and the Site row (#172) at 18:14. The walk
passed 337 of 339 steps; its 2 FAILs and the design round's F1 are the same cut card, and its fix (#202) merged at
21:13 UTC (b52a409). Build start to merge: 4 h 49.

## Every loop the slice ran

| Loop | From, to (UTC) | Rounds and result | Evidence |
|---|---|---|---|
| Spec and plan, #180 | 05:23 to 05:39 | one spec pull request; plan audit 1 FAIL 3 (font lists, the pick's call in `List.svelte`, DRY+KISS), then PASS; plan audit 2 PASS at 276dd52 (spec N5) | `git log`; plan audits 1 and 2 |
| Gauntlet, S7-1 (#190) | 11:06 to 14:57 | four builders on one branch, three critics, a lead. 19 pieces; G4 2 rounds, G11 1, G12 2, G13 3, G15's N3 check 4 (before the owner's 14:03 cap of 2), G14 2, G6 3 (the last under the cap), the rest 1 or 2. Every fix judged | the Gauntlet file |
| CI fail-fast | 12:06 to 13:27 | three runs (48294512410, 48299333033, 48301941189) cancelled 8 or 9 of 10 browser pieces after one red, so WebKit verdicts for G11 and G13 waited about 80 minutes; the owner's speed rule (3) and #192 (merged 14:48) ended it | Gauntlet file, round 2 and 3 notes |
| #190 review and merge | 15:07 to 15:55 | 276dd52 FAIL 2 (I1 a red `saves.spec.ts:539`, I2 `## Reaches`); I1's fix (a fresh game when under 120 ticks are left) was refused by the auto-mode check as a change to a step 5 check, and waited on the owner's word; 2be49d2 PASS 15:45; merged ba090cb | #190's audit and comments |
| Red `main` | 16:39 to 17:58 | ci 48351717813 on 739dec9 red on `[tablet] settings.spec.ts:107`: a late focus in `languages.ts` that #190 added, an intermittent race (8b547ae at 17:18 was green). #197 (17:25) FAIL 1 (a held arrow in its own test), fixed; its audit cherry-pick kept the session's committer, `commit-authors` failed; #198 carried the same work (opened 17:35, 2b88a14 PASS), merged 4cc906a | the two focus-race audits; flaky record `settings-keys-keep-english` |
| S7-2 Examples #79 | 16:30 to 17:27 | G17 critic MEETS at 698b59e; review 698b59e PASS, no Important; merged on preview 175 (ba090cb), before #198 | Examples audit, #79's comments |
| S7-3 Site #172 | 17:36 to 18:14 | review b795b6d PASS; merged | #172's comments |
| Queue-row pull requests | 18:45 to 18:47 | Framework #200, Site #173, Examples #80: merged | GitHub |
| 7-w walk | 18:21 to 18:56 | 337 of 339 PASS; 2 FAIL: the Keep question cut in a 212 px box ("Keep English?" from Spanish at 640 by 212; 日本語 from English in the example's box). Recheck on #202 d1a3238: 154 of 154 | the walk file |
| #202 fit fix | 19:12 to 21:13 | d1a3238 built to the walk's two cases at Normal; review round 1 (Opus standing in) 122dac5 FAIL 1: answers still cut at Bigger text 2 in 212 px boxes. Round 2 414c1a0 PASS; merged as b52a409 | b372cc6 |
| 7-d design round | 18:21 to 20:02 | Fable stopped at 18:48 at its usage limit with 2,393 pictures and no audit; seen at 19:19 (the coordinator's record); the owner's card at 19:44 put Opus 5.5 in its place; first look 03d8861 FAIL 2 at 20:02 (F1 = #202's Bigger 2 cut, F2 the Examples pin). Last look owed | the design round file |
| 7-s, 7-o | not yet | wait on the last look (#202 merged) | |
| 7-r this file | from 20:06 | | |

## What slowed step 7, and the cut

1. **The cut card got past every check before the walk (found 18:56, three hours after merge, and still open).**
   The journey, both critics and two reviewers each looked at the Keep question in the short box and each missed the
   answers under the card's fade. Cut: one measure, "every part whole inside each box that clips it", in the review
   lesson (rule PR), in the critic's brief (`history.md`) and as one shared journey helper (row 7-v).
2. **The fix was built to the finding, not to the lesson (#202 round 1, 47 minutes from build to FAIL).** Cut: a
   finding on a shell screen's fit names the lesson's whole list as its criteria (`history.md`).
3. **A model's usage limit stopped a thread silently (1 h 14 on the design round; #202's review waited).** Cut: a
   standing stand-in model in Settings (rule PR) and a restart in the same turn (`history.md`).
4. **A red `main` from a late-focus race, then a second pull request for a committer (1 h 19 red by run, 16:39 to
   17:58).** The same late focus raced in #172 a day earlier and is written four ways in the shell, one with no check
   (#198's P1). Cut: row 7-fr widened to one helper and a source test that fails on a fifth copy; the committer line
   in every builder's brief (`history.md`).
5. **WebKit verdicts waited on cancelled CI pieces (about 80 minutes, 12:06 to 13:27).** Already cut by the owner's
   speed rule (3) and #192. Nothing to add.
6. **One check took four judging rounds (N3, colour names, 13:27 to 14:00).** Already cut by the owner's 14:03 rule
   (2 rounds a piece, then a queue row). Nothing to add.
7. **Not slow, and kept:** every owner choice asked before the spec opened (16 minutes to merge); four builders on
   one branch with no file clash; the walk and the design round side by side; step 8 planned and built meanwhile.

## Lessons and their homes

| # | Lesson | Home |
|---|---|---|
| L1 | "Whole" was measured against the page, not against the card that clips with a fade: `questionProblems` (`languages.spec.ts`) passed answers under the fade; critic B's frame log read the canvas and strip while the question was up; G17's critic shot the cut picture and reported MEETS | `REVIEW.md` short-box lesson: "every part whole inside each box that clips it" (rule PR); row 7-v (one shared measure, a test); `history.md` lesson for the critic brief |
| L2 | The question was measured only one way: critics asked from English; the cut showed on "Keep English?" asked from Spanish (a longer line) and on the two-line Japanese title | the same `REVIEW.md` lesson: "each question asked both ways" (rule PR); #202's cases |
| L3 | A fix built to the walk's two Normal-text cases failed review at Bigger text 2 | `history.md` lesson (finding and fix briefs carry the lesson's whole list) |
| L4 | A focus put a frame late raced a player's arrow twice (#172 `Dialog.svelte`, #198 `languages.ts`), and the same shape stands in `navigate.ts` twice | row 7-fr widened: one helper and a source test that fails on a new copy (`CLAUDE.md`'s loop, step 10: seen twice, a diff shows it) |
| L5 | A model at its usage limit stops a thread with no report | `CLAUDE.md` Settings: a stand-in model (rule PR); `history.md` lesson for the coordinator's restart |
| L6 | A cherry-picked audit kept the session's committer (#197) | `history.md` lesson (builder brief); a second sighting makes it a pre-push hook. `commit-authors` caught it, as it should |
| L7 | The Examples pin was left behind a later shell fix again (#198 after #79) | step 6's `history.md` lesson, marked seen again, now also read by the pulse |
| L8 | `## Reaches` left out callers again (#190 I2), with Graphify 14 hours behind for the whole step | step 6's `history.md` lesson, marked seen again, with the stale-index line; told to the owner (Graphify says a push re-indexes, and it did not) |
| L9 | The retrospective's own rule held step 8's build, against the owner's speed rule (2) of 14:03 UTC | `staged-path` Slice end and Retrospective tidied (rule PR) |
| L10 | A fix to a red `main` that changes an earlier step's check waits on the owner (the auto-mode check, #190 I1, about 15 minutes) | no change: it is the check doing its job, and the owner answered |

## The reviewer tested on what got past it

Each miss found after its pull request merged, read against the prompt the reviewer or critic had (`review`,
`REVIEW.md`, the spec, the brief). As in steps 5 and 6, replayed by reading the prompt and the evidence, not by
running a fresh reviewer on the old diff.

| Miss | Found | What the prompt held | Gap | Now |
|---|---|---|---|---|
| "Keep English?" from Spanish, answers cut in a 212 px box (walk FAIL 1) | the walk, after #190 merged | `REVIEW.md` (since #189): measured in a real example's 212 px box, Normal and Bigger 2, dyslexia letters, English and Spanish. #190's reviewer leaned on journey "8: in the example's short box" and wrote that the real frame was the critics' | the journey's `questionProblems` checked "whole on the page", not inside the card; critic B's frame log measured the canvas and the strip, asked from English only, letters off only | #202 (inside the card) and row 7-v (inside every clipping box); the lesson's new words |
| 日本語 from English, answers cut in the example's box (walk FAIL 2) | the walk | G17's critic brief: the real frame at text 0 to 2; Examples #79's review: the smallest phone | the critic took `short667-09-keep-japanese-question.png` showing the cut and reported MEETS: its 24 measured runs were menu, pause and play, not the question; the Examples `REVIEW.md` has no short-box lesson and #79 changed no shell file | the critic-brief lesson (every shot measured); the walk caught it as it should. An Examples lesson is not proposed: #202 and the pin bump fix the cause, and the Framework lesson covers the shell |
| The late focus racing an arrow on `main` | `main`'s CI, 16:39 | `REVIEW.md` held-key lesson (the test side only) | a race in the product that passed nine of ten pieces; no lesson names a late focus | #198; row 7-fr's source test |
| The example on preview 175 after #198 | the walk's notes, the design round F2 | step 6's `history.md` lesson | #198's brief did not name the pin (a red-`main` fix, not a step fix) | lesson marked seen again; the pulse reads the pin |
| #202 round 1 at Bigger text 2 | #202's review, before merge (not a miss: the review did its job) | | | |

## Prune

- `REVIEW.md`: all four lessons caught something this step (the template lesson, #190 I2; the changed check, #202
  and #198's bodies; the held key, #197 I1; the short box, #202 round 1). All kept. The short-box lesson grows by
  one row; the file is at 60 of 60.
- `history.md` Lessons: step 5's three and step 6's four were followed or caught a repeat; two marked seen again,
  four added. None dropped.
- `staged-path`: the Retrospective line loses its repeat of Slice end ("the first one included, begun as Slice end
  says") and "at each retrospective"; "The next slice's build starts once that pull request is open" goes, by the
  owner's 14:03 UTC rule. The file stays at 90 of 90.
- Tests: none found that no longer catches anything. `questionProblems` and `languageProblems` are named in row 7-v to
  become callers of one measure, not deleted.
- Flaky records: step 7's two (`settings-keys-keep-english`, `saves-forty-reloads-out-of-time`) are closed;
  open without a `Closed:` line: two from 2026-12-08, under the
  cap of 5.
- Project memory: duplicate lines about the audit cherry-pick merged into its own file; step 7's two memory files
  point here for the story.

## The rule-change pull request (lane 3, the owner's yes)

1. `REVIEW.md`, the short-box lesson, one row longer: "... English and Spanish, each question asked both ways; every
   part whole inside each box that clips it (a card's fade too, not only the page); a word cut or broken mid-word is
   Important (E2, #186, 7-w)."
2. `CLAUDE.md` Settings, Models and effort, one sentence added in the same rows: "A model at its usage limit is stood
   in for by Opus 5.5, same effort, until it resets." It makes the owner's 19:44 UTC card standing, so no card is
   asked and no thread waits next time.
3. `staged-path`, Slice end and Retrospective: the next slice is planned and built meanwhile; the retrospective's
   lessons go into the building slice's briefs, in place of "the next slice's build starts once that pull request is
   open". It writes down the owner's speed rule (2) of 14:03 UTC, which already governs.

Each has its entry in `.claude/kit/differences.json`; 2 and 3 are kit issues and go upstream to
`mcthaydt/claude-md-kit` (owner, 2026-12-08 16:20 UTC). Lane 1 in the same pull request: this file, the queue rows
and `history.md`. Checks: `kit-match.test.ts` and `rules-length.test.ts`.

## Queue rows

Framework `queue.md`: 7-fr widened (one late-focus helper and a source test), 7-v added (one "whole in view" measure
for the journeys; #202 has merged), 7-r brought up to date.
