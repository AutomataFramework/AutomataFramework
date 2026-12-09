# Step 5 Saves: retrospective (slice end SE-5)

- Current task: SE-5, the retrospective of step 5 Saves, a fresh thread (Opus 5.5, medium) that built nothing in the
  slice; this file and its rule-change pull request.
- Last commit: written on branch `claude/project-thread-c6w47r` from 628f61f (Framework `main` 86f838c plus the walk,
  the design round and an `owner-rules.md` line), 2026-12-09 02:08 UTC (thread start) to 02:16 UTC (commit a0124c5);
  the fixes after its review and plan audit carry their own commit times.
- Next step: the owner's yes on the rule changes (lane 3), its plan audit and its one review; the Editors line rides in
  its own Editors pull request.
- Open decisions: none (the owner said yes to the rule changes and to the verdict-line permission, 02:22 UTC).

Read: Framework `CLAUDE.md`, `owner-rules.md`, `staged-path` (Retrospective), `review` (Lessons), `build` (Prune),
`REVIEW.md`, the spec `specs/2026-12-08-step-5-saves-design.md`; plan audits 1 to 5; #162 implementation audits 1
and 2; Examples #73 audits 1 and 2 (Examples branch `claude/project-thread-qhcjtb`); Site #169's audit (Site `main`);
the walk `2026-12-09-step-5-saves-e2e-walk.md` and the design round `2026-12-09-step-5-saves-design-round.md`; the
flaky records dated 2026-12-08 and 2026-12-09; project memory `step-5-plan.md`. Times below are read from GitHub
(pull request created and merged) and the audits' own lines. Graphify: not used; this change holds no code.

## The slice in one line

Started 2026-12-08 at 18:11 UTC (the spec thread opened, after #157 merged at 18:04 by GitHub and lifted the freeze), still open at
02:16 UTC 12-09 (commit a0124c5): 8 h 05 by then, with #173 (the design round's fixes), the screens page and the owner's walk
left. The parts that were merged work: the walk passed 102 of 102 steps.

## Every loop the slice ran

| Loop | From, to (UTC) | Rounds and result | Evidence |
|---|---|---|---|
| Spec and plan, #158 to #161 | 12-08 18:11 to 20:07 | 4 spec pull requests, 5 plan-audit rounds: 3e9579c FAIL 4, 9a8b1ac PASS; 85c5828 FAIL 1, a3ea7db PASS; df99f12 FAIL 2, 952a1c5 PASS; ca9b482 PASS; f754b09 FAIL 2, 8955626 PASS. 7 owner decisions (D1 to D7), each its own card, 18:55 to 19:47, plus 3 cards that settled no product choice (post PASS on #158, 18:41; post PASS on #159, 19:10; branch sharing, 19:58) | plan audits 1 to 5; `owner-rules.md` 18:41 to 19:58 |
| Gauntlet | none | The spec's "The Gauntlet" section asked for a lead (Fable) and builder and critic pairs, 3 rounds. No lead or critic thread ran; S5-1 went from four builders straight to its one reviewer. A rule not followed | the project's thread list 17:30 to 02:15 UTC; no Gauntlet file in `audits/` |
| S5-1 build, #162 | 20:07 to 22:21 | four builder threads on one shared branch (S5-1a 20:07 to 20:12, S5-1b 20:07 to 20:15, S5-1c 20:12 to 20:29, S5-1d from 20:15); three merges of `origin/step-5-saves` into itself; no file clash | thread list; `git log` merges 20:13, 20:17, 20:29 |
| #162 review and fix | 22:21 to 23:29 | 0f09b76 FAIL 5 important (two checks that could not fail, Reaches, focus lost after a question, pad and keys untested); owner's screens "Approved" 22:56; b05e9e4 PASS 23:10; final 475e47c; merged aacc992 | #162 audits 1 and 2 |
| CI change beside the slice | 21:44 to 22:58 | 6 to 10 browser pieces, filled by time (#165, #166, #167), owner card 22:25 | `owner-rules.md` 22:25 |
| Flakes | 22:3x to 00:50 | four red runs on timing: page loading bar (#162 f9f5040, then `main` 9e59075), settings arrow (`main` 393c8d3; fixed #170, 23:42), saves Back race (8c10fa1; fixed #172), question late focus (#172 head 1821cda; fixed #172, 00:50). #169 closed, its fix folded into #170 | `flaky/2026-12-08-*`, `2026-12-09-*` |
| S5-2 Examples #73 | 23:54 to 00:31 | waited on S5-1 on npm; 386ce44 FAIL 3 important (menu line told the player to do the thing that does not save; no save-over case; no hash check); 631067a PASS; final 029431e; merged 05487d3 | Examples audits 1 and 2 |
| S5-3 Site #169 | 00:36 to 00:51 | 55a034c PASS first time; merged 837c0fd | Site audit `2026-12-09-site-saves-row-1` |
| SE-1 walk | 00:58 to 01:19 | 102 of 102 PASS, keys, pad and touch, three sizes | the walk file |
| SE-2 design round | 01:10 to 01:31 | 86f838c FAIL 2 important (F1 words split beside the bin; F2 a question's second answer hidden in a short box); fixes in draft #173 (opened 01:54, head 4771372), last look running | the design round file |
| SE-3 screens page, SE-4 owner walk | not yet | waits on #173's pictures | |
| SE-5 this retrospective | 02:08 to 02:16 (first commit) | started beside #173's last look (owner, 02:06 to 02:08) | this file |

## What slowed step 5, and the cut

The owner said at 02:06 UTC "we've been working on this for too long". Measured from the table:

1. **Owner answers reopened a merged spec, four times (about 1 h 40).** The spec merged at 18:47 with D1 to D7
   open; each answer then took a spec pull request, an audit round and a merge (#159, #160, #161). The build could
   not start until 20:07. Cut: ask every open choice as soon as the draft names it, back to back (the owner's rule is
   one choice per card, kept); keep the one spec pull request open while answers come in; audit once after the last.
   Home: `history.md` Lessons (a process lesson no diff shows).
2. **The slice end ran in order (about 1 h).** Walk, then design round, then fixes, then screens page, then owner
   walk, then retrospective, as `staged-path` said. The walk and design round already overlapped by 9 minutes; the
   rest waited. Cut: walk and design round side by side, the retrospective as soon as both have audits, the next
   slice planned meanwhile; only its build waits (owner 02:06 to 02:08 UTC). Home: `staged-path` Slice end, in the
   rule-change pull request; `owner-rules.md` line written.
3. **Owner cards only to post a PASS line (3 cards, and #139 before).** The auto-mode check refuses a session
   posting "<sha> PASS" without the owner's word, though the owner's merge permission (history, 2026-11-27) covers the
   merge. Each card waited on the owner. Cut: a standing permission that names this exact step. The owner gave it
   on a card (2026-12-09 02:22 UTC, "Yes, for every pull request"); the wrap-up thread wrote it into `history.md`
   and `owner-rules.md` (0061b43), after the auto-mode check refused this thread's edit.
4. **Flakes after the CI change (four red runs, three fix pull requests, 22:3x to 00:50).** Running 10 pieces with
   two workers made WebKit frames slow enough that tests holding a key across frames, and two real races in the
   shell, showed up on `main` and on the slice's own pull requests. Cut: a CI change that adds pieces or workers runs
   the full browser suite three times on its own pull request before it merges (stress runs, not reruns to green).
   Home: `history.md` Lessons; the held-key half is a `REVIEW.md` lesson and queue row 5-j.
5. **Examples and Site waited on S5-1 on npm (S5-2 opened 25 minutes after #162 merged).** Not cut: the example
   needs the shell's published code. Both went from open to merged quickly (37 and 15 minutes).

## Lessons and their homes

| # | Lesson | Home |
|---|---|---|
| L1 | Ask all of a spec's open choices at once, one per card; audit once after the last answer | `history.md` Lessons |
| L2 | Slice end side by side; next slice planned meanwhile | `staged-path` Slice end (rule PR) and `.claude/kit/differences.json` O6; owner line 02:06 to 02:08 UTC. Upstream: a kit issue, for `mcthaydt/claude-md-kit` (owner 2026-12-08 16:20 UTC), queue row 5-up; the other three repos, row 5-o6 |
| L3 | Three checks that could not fail (#162 I1 idle-frame stat, #73 I3 non-null only, criterion 7's overflow measure on split words): a new check names the change that turned it red | `REVIEW.md` lesson (rule PR) |
| L4 | A key or pad button held across frames on a screen races the 800 ms repeat; seen twice (#152, #170) | `REVIEW.md` lesson (rule PR); hook, queue row 5-j (seen twice, `review` Lessons) |
| L5 | Short game boxes hide shell UI: F1, F2, P2 and 4-m all live in the 640 by 360 phone or the example's 212 px box; a word broken mid-word was called a nit (#162 N6) and Important (F1) | `REVIEW.md` lesson (rule PR) |
| L6 | Template readers left out of Reaches a third time (#94, #122, #162) | hook, queue row 5-h; the existing `REVIEW.md` lesson stays (it caught #162 I2) |
| L7 | CI changes that add pieces or workers: three stress runs first | `history.md` Lessons |
| L8 | Four builders on one shared branch worked, no clash | `history.md` Lessons (keep doing it) |
| L9 | An owner answer left stale lines elsewhere in the spec (criterion 14's "second New game", the sign "the same everywhere") | fixed in the spec (rule PR); the plan audit already checks one story per round, no new rule |
| L10 | The Gauntlet did not run | not a rule gap: `gauntlet` and the spec both say it. The coordinator starts it with step 6's planning (its note 02:08 UTC). Reported to the owner, as a broken rule is |
| L11 | Two shell races (Back during the shell's own `go`; a question's late focus) reached `main` | regression tests landed with #172 (`saves.spec.ts` 13b journeys); a related risk is row 5-b |

## The reviewer tested on what got past it

Each miss found after its pull request merged, read against the reviewer's prompt (`review`, `REVIEW.md`, the spec).
These replays were done by reading the prompt, not by running a fresh reviewer on the old diff; that would be one
Fable session per miss, and none was started.

| Miss | Found | What the prompt held | Gap | Now |
|---|---|---|---|---|
| F1, words split beside the bin | design round | criterion 7 "no word cut"; the reviewer saw it (N6) and tagged it Nit because nothing overflowed | the prompt did not say a word broken mid-word is cut | `REVIEW.md` lesson L5; #173's measure fails on a split word |
| F2, second answer hidden | design round | the device matrix (small phone upright, tablet, computer); #162's reviewer drove 640 by 360 and saw only pause scroll; #73's reviewer saw the saves list short (N3) | the example's 212 px box on a sideways phone is in no profile | `REVIEW.md` lesson L5; #173 adds a 640 by 360, 212 px journey |
| Question late focus | #172's CI | "keyboard alone" walks; nothing on a key pressed in the frame a question opens | races by fast input are not asked for | regression test in #172; WebKit-only races stay for CI |
| Back during the shell's `go` | #162's own CI, then #172 | nothing on two Backs in one frame | as above | regression test in #172; row 5-b |

## Prune

- `REVIEW.md`: the one older lesson (template readers) still catches (#162 I2): kept. Three lessons added, the
  file is at its 60-row limit; the next retrospective must drop or merge one to add one.
- `verify`: the pause line was out of date (no Save, no Load): corrected in the rule PR (owner 02:06 UTC, N5).
- Tests: #162 replaced criterion 11's check that could not fail; #73's come-back case now compares the hash. No
  other test was found that no longer catches anything; none deleted.
- Flaky records with no `Closed` line: three (loading bar, menus stick, test-game build), under the cap of 5.
- Project memory: `step-5-plan.md` cut to where things are and what is still owed; the D1 to D7 story is in the
  spec and `owner-rules.md`.

## The rule-change pull requests (lane 3, the owner's yes)

Framework (this branch):

1. `verify` skill, pause line: "Resume", "Save ›", "Load ›", "Settings ›", "Main menu" (owner card 02:06 UTC, N5).
2. `staged-path` Slice end: side by side, next slice planned meanwhile (L2), with its `differences.json` entry.
3. `REVIEW.md`: lessons L3, L4, L5, with their `differences.json` entry.
4. The spec's sign lines 149 and 626 say where the sign really sits, as the owner approved on #162 (F4); criterion
   14's "a second New game" follows D6 (Examples #73 N1).

Editors: `CLAUDE.md` "Tests: `bun test`" becomes "Tests: none yet" (owner card 2026-12-08 20:54 UTC), its own pull
request, since it is another repository.

Lane 1 in the same Framework pull request: this file, the walk, the design round, the queue rows, `history.md`
Lessons and the `owner-rules.md` lines. Kit checks run: `kit-match.test.ts` and `rules-length.test.ts`, 40 pass.

## Queue rows added

Framework `queue.md`: 5-n (#162 nits N1 to N4, N6, N7), 5-f (F5), 5-c (no focus after "Click to try"), 5-y (saves
lists in the 212 px box, P2), 5-a (dyslexia letters draw "ó" as "o´", P3), 5-k (settings pad test holds the d-pad),
5-b (a Back during the shell's own move), 5-h and 5-j (hooks); E2 folded into 4-m; rows 5, 5-t, 5-w, 5-d and 5-r
brought up to date. Examples `queue.md`: private-names and fork-guard never start on pull requests; E1, the top bar
cuts the example's name on an upright phone.
