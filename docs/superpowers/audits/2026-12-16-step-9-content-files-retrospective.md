# Step 9 Content files: retrospective (slice-end row 9-r)

- Current task: 9-r, the retrospective of step 9 Content files, a fresh thread (Opus 5.5, medium) that built nothing
  in the slice; this file, its queue rows, its `history.md` lines and one rule change for the owner.
- Last commit: written on branch `claude/project-thread-cd16rp` from Framework `main` 88500c8 (#225's merge); thread
  start 2026-12-16 02:59 UTC.
- Next step: none of this thread's. The design round's last look on #229, then 9-s and 9-o, are the wrap-up thread's.
- Open decisions: one owner card, the two rule changes below.

Kept light, as step 8's was. Read: the spec `specs/2026-12-09-step-9-content-files-design.md`, the critics' audits
(`2026-12-15-step-9-card-and-tip-critic-a.md`, `2026-12-15-step-9-content-files-critic-b-preload.md`), #217's review
(`2026-12-16-step-9-content-files-1-implementation-audit.md`), #222's and #224's reviews, the walk (5e87c5f on
`claude/project-thread-fxjvr6`, "6df527b PASS"), the design round (4fd4914 on `claude/project-thread-hx1ek6`,
"1e54b02 FAIL: 2 important"), the build thread's messages, `REVIEW.md`, `history.md` Lessons and the hooks. Times are
read from GitHub (pull request created, merged, timeline events). Graphify (Framework) is indexed at 88500c8, this
branch's base: `graphify_callers previewLinkEdit` gives two callers (`bashChecks` for `gh pr edit`, `mcpChecks`), which
is the gap below.

## The slice in one line

Spec #205 merged 11:35 UTC 12-15 (written 12-09, held by the open pull request limit and the owner's pause). Build
22:41 UTC 12-15 to #217's merge at 00:54 UTC 12-16: **2 h 13**, against step 8's 6 h 56. Examples #87 01:29 to
01:55, Site #177 02:00 to 02:10. Walk "6df527b PASS" (285 steps, 0 FAIL) at 02:57; design round 2 Importants at 02:33,
fixed on #229 (opened 02:55, last look running). One flake cost #222 56 minutes (01:37 to 02:33).

## Every loop the slice ran

| Loop | From, to (UTC) | Rounds and result | Evidence |
|---|---|---|---|
| Spec #205 | 12-09 20:25 PASS, PR 12-15 11:19 to 11:35 | plan audit 1 FAIL (4 Important), "1fd7e6f PASS"; the PR was refused by the open pull request limit at 12-09 ~21:00 (#193 #201 #202), then the owner's pause | `step-9-plan` notes; #205 |
| S9-1 build, three parts, one branch | 22:41 to 23:32 | S9-1a, S9-1b, S9-1c in parallel; #217 opened 23:15 | build thread |
| Critic A (card, tip) | 23:32 to 00:06 | **4 rounds**: 21b32bf FAIL 3; f596cf5 FAIL 1 (R1, made by the I2 fix); 6f02213 FAIL 1 (R2, made by the I1 fix); "1a44235 PASS" | critic A's audit |
| Critic B (preload) | 23:32 to 00:07 | **3 rounds**: 21b32bf FAIL 3; 6f02213 FAIL 2 (R1 made by the I1 fix; R2 a step that could not fail); "1a44235 PASS" | critic B's audit |
| #217 review | 00:11 to 00:54 | "8855c80 FAIL: 2 Important" (two edge-case tests the spec named; the body); "51e564a PASS"; merged ccc09b3 | #217's audit, timeline |
| #222 (kind "constructor", rows 9-rn, 9-cn) | 01:11 to 02:33 | "936ced7 PASS"; dequeued 01:37 by a tablet flake; #224 fixed it (01:55 to 02:15); re-queued, merged | #222 timeline |
| S9-2 Examples #87 | 01:29 to 01:55 | "2452acb FAIL: 1 important" (a file that fails or comes late), "153ab31 PASS" | Examples audit |
| S9-3 Site #177 | 02:00 to 02:10 | PASS with notes N1, P1, P2 | Site audit |
| 9-w walk | 02:10 to 02:57 | 285 steps, 279 PASS, 6 NOTE, 0 FAIL | walk file |
| 9-d design round | to 02:33 | I1 "Loading" English in ja/zh/ko; I2 the card over the picture on an upright 360x640 phone | design round file |
| Fix #229 | 02:35 to now | built, Fable review and last look running | #229 |

## What slowed step 9, and the cut

1. **The open pull request limit (Settings: 3) held finished docs work, twice.** The spec waited for a slot on 12-09
   (refused at ~21:00 with #193, #201, #202 open); step 7's retrospective waited about 2 h the same evening (#203,
   opened 22:34 once #202 merged). Now, at 03:00 UTC 12-16, #227 (a spec), #228 (queue rows) and #229 (a fix) are
   open, and four finished pieces wait behind them: this retrospective, the wrap-up's docs, the 3D rows and the 10c
   plan to come. Five of those seven are lane 1 docs, which merge on green and touch no code. Cut: rule change 1.
2. **A body edit over `gh api` drops the preview link line, and then ready is refused until a push.** The preview job
   (`preview.yml`) writes the line on opened, synchronize, reopened and ready_for_review, never on an edit; the hooks
   refuse ready and merge without it (`previewLink`, KIT-p). The hooks also refuse an edit that drops the line, but
   only on `gh pr edit` and the GitHub MCP route: the `gh api -X PATCH repos/<o>/<r>/pulls/<n>` route, the only one
   sessions can use (gh pr edit needs GraphQL), runs `bodyChecks` and not `previewLinkEdit` (`rules.mjs` line 691; the
   kit's copy is the same). First noted 12-08 (coordinator note), seen again in step 9 (the coordinator's report).
   Seen twice and a diff shows it, so it becomes the hook's own check (CLAUDE.md, the loop, step 10). Cut: rule
   change 2, a kit fix.
3. **Critic rounds ran past the owner's cap of 2 (owner, 2026-12-09 14:03 UTC).** Critic A ran 4 rounds and critic B
   3, in 35 minutes; the step lost little time, but each later round judged a defect the previous fix had made (A's
   R1 and R2, B's R1), and two more fix-made defects got past every round to the design round (below). The cap says
   leftovers become queue rows; nobody stopped at 2. Cut: a `history.md` lesson for the lead's brief.
4. **#217's review failed on the body and two missing edge-case tests (26 minutes).** The fourth sighting of the
   shared-branch body lesson (#177, #190, #193, #217). Cheap each time; marked seen again.
5. **One tablet flake dequeued #222 (56 minutes).** Fixed, not retried (#224, flaky record closed). Nothing to cut.
6. **Not slow, and kept:** three parts on one branch with no clash; S9-2 and S9-3 each merged within 26 minutes; the
   walk and the design round side by side; the walk found no FAIL.

## Lessons and their homes

| # | Lesson | Home |
|---|---|---|
| L1 | A finished docs pull request waits on the open pull request limit while lane 2 work holds the slots | rule change 1 (owner's card) |
| L2 | A `gh api` body PATCH drops the preview link line; the hook guards only the other two routes | rule change 2 (kit upstream, owner's card); `history.md` lesson until it lands |
| L3 | A fix can make the next defect: critic A's I1 fix (card above the highest touch control) put the card on the picture of an upright phone (design I2); its I3 fix ("Loading" in the player's language) was checked in Spanish only, whose words are in the first file, not in ja/zh/ko, whose words come later (design I1) | new `history.md` lesson |
| L4 | The 2-round cap was not kept (A 4 rounds, B 3) | new `history.md` lesson |
| L5 | #217's body (I2) and its Checked line (N7) were not brought to the head | step 6's `history.md` lesson, marked seen again |

## The reviewer tested on what got past it

Replayed by reading each prompt against the evidence, as in steps 5 to 8.

| Miss | Found | What the prompt held | Gap | Now |
|---|---|---|---|---|
| "Loading" English in ja/zh/ko (design I1) | the design round | critic A's I3 named the device language; its recheck read "Cargando" on an English device | the recheck used the one language whose words load first; `start.ts` dresses the screen once, before `languages.ready()` | #229 dresses it again; a Japanese case in `loading-tip.spec.ts`; L3 |
| The card over the picture on an upright 360x640 phone (design I2) | the design round | critic A: no pad, chip or pause covered; recheck R1 measured those at every size | nobody measured the card against the picture, which board 2 keeps in view on the phone | #229, a case that the card covers under a third of the canvas; L3 |
| A pane's first read with no catch (walk N6) | the walk, as Examples #87's review N6 had | Examples review: nit | rare; judged a nit both times | Examples row (wrap-up) |
| Two edge-case tests the spec named (#217 I1) | the review | critic B's I2 named three journeys; the spec's Edge cases named two more | the critics owned criteria 9 to 14; criterion 15 had no owner before the review | fixed at 51e564a |

## Prune

- `REVIEW.md` (60 of 60): the short-box and template lessons caught things this step (critic A R1, #217 I2); nothing
  added, nothing dropped.
- `history.md` Lessons: one marked seen again (L5), three added (L2, L3, L4); none dropped.
- Tests: none found that no longer catch anything.
- Flaky records: #224's closed; 3 open in Framework (`2026-12-08-page-journey-loading-bar-tablet`,
  `2026-12-08-test-game-build-two-workers`, `2026-12-15-cold-browser-packages-slow-mirror`), under the cap of 5.
- Project memory: step 9's memory files point here for the story.

## Rule changes (one pull request, the owner's card)

1. **Open pull request limit.** `CLAUDE.md` Settings "Pull requests open: 3" becomes 5, and "Branches ... 5 at most"
   becomes 7, as a project line in `.claude/kit/differences.json` (a Settings number, like O5's pieces). The other way
   the card offers, lane 1 pull requests not counted, changes the kit's hook and goes upstream.
2. **The preview link line on a `gh api` body edit.** The PATCH route also runs `previewLinkEdit`, with a case in
   `rules.test.ts` (red before the fix, green after; 83 of 83 pass with it). `rules.mjs` and `rules.test.ts` are
   kit-owned (`kit-match.test.ts`), so by the owner's rule (2026-12-08 16:20 UTC) it goes to mcthaydt/claude-md-kit
   first, then comes in with the next kit update. The tested diff is
   `/mnt/project-files/step-9-retro/kit-preview-link-patch-route.diff`.

Both are lane 3. Neither is in this branch until the owner says yes.

## Queue rows

Framework `queue.md`: 9-r brought up to date; 9-rn's N7 answered here (a line, nothing to build); 9-kl added (rule
change 2 upstream, then the kit update).
