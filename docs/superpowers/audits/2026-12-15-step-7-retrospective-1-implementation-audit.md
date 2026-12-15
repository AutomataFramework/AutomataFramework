2aa2742 PASS

# Step 7 retrospective (Framework #203): the one review

- Current task: the lane 3 review of draft #203, head 2aa2742; Fable 5.2, medium (the reviewer Settings names), a
  fresh session that wrote and audited nothing in it.
- Last commit: this file, on branch `claude/project-thread-cixzal` from `main` 5f4cd49; written 2026-12-15 11:57 UTC.
- Next step: the builder cherry-picks this file (McThayDT as author and committer), posts the verdict line and the
  plan auditor's recheck line, and queues the merge. No fix is asked.
- Open decisions: none. The three rule changes carry the owner's "Yes, all three" (card, 2026-12-09 20:16 UTC; line
  169 of `owner-rules.md` on the branch).

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

Read from `main` 5f4cd49: `REVIEW.md`, `CLAUDE.md`, the `review` and `staged-path` skills, `features.md`'s place in
the order. Read at 2aa2742: #203's body, the diff `origin/main...2aa2742` (9 files, 265 lines added, 15 removed), the
plan audit in it, `owner-rules.md`, `queue.md`, `history.md`. Graphify: Framework's index is at 5f4cd49 (built
2026-12-15 11:37 UTC), the branch's base. The diff holds no code and changes no exported symbol, so there are no
callers to look up; `graphify_find askFirst` finds nothing (it is a function inside `navigate.ts`), so the code the
queue rows name was read from the files.

## Order (as `REVIEW.md` says)

1. Acceptance criteria, each checked:
   - The retrospective names every loop with its times, what slowed the slice, each lesson's home (L1 to L10), the
     reviewer replays (by reading, said plainly) and the prune. Times read again from GitHub and they hold: #180
     05:23 to 05:39; #189 opened 11:04; #190 merged 15:55 (ba090cb); #192 merged 14:48; #197 opened 17:25; #198 17:35
     to 17:58 (4cc906a); #200 merged 18:47; #202 merged 21:13 (b52a409); #193 (step 8) merged 21:06, so "built
     meanwhile" is what happened. The sums hold (11:06 to 15:55 is 4 h 49; 16:39 to 17:58 is 1 h 19; 18:48 to 20:02 is
     1 h 14). PASS.
   - Queue rows 7-fr (widened), 7-v (added), 7-r (up to date), and 5-o6 and 5-up (widened by the plan audit's I1).
     The files they name exist (`questionProblems` and `languageProblems` in `languages.spec.ts`; `askFirst` at
     `navigate.ts` line 180, its late focus at line 189). PASS, with N1.
   - `history.md`: four lessons added (lines 90, 97, 103, 109) in the `review` skill's form, two marked SEEN AGAIN
     (lines 72 and 85). PASS.
   - The kit-owned files match the kit but for listed differences and stay inside their rows. PASS (checks below).
2. `## Reaches`: no code changed. The readers it names by search are the right ones (`kit-match.test.ts`,
   `rules-length.test.ts`, every session that loads the files). I searched the rules, skills and hooks for words the
   three changes could clash with; see P1.
3. The feature map: no journey is touched.
4. Standing rules: none is broken. Commits: all eight authored and committed by McThayDT, no Claude trailer
   (`git log --format="%an | %cn"`). The live-state folder is gone from the branch. The body ends with
   "Requested by **McThayDT**" and carries the preview link line.
5. What the criteria missed: the notes below.

## The three rule changes against the owner's words

- `REVIEW.md` lines 48 to 50: "each question asked both ways; every part whole inside each box that clips it (a
  card's fade too, not only the page)", as the card says. 50 lines, inside its 60 rows.
- `CLAUDE.md` line 90: "A model at its usage limit is stood in for by Opus 5.5, same effort, until it resets." One
  sentence, in Settings, where models are set "and nowhere else". No other file states a model for a stand-in.
- `staged-path` lines 30 and 31: "planned and built meanwhile"; "Its lessons go into the building slice's briefs";
  the old "The next slice's build starts once that pull request is open" is gone. It matches the owner's speed rule
  (2) of 2026-12-09 14:03 UTC (`owner-rules.md` line 158). The prune drops only words said twice.
- Each has its `differences.json` entry with a reason; nothing else in the rules files changed.

## Checks run (at 2aa2742, in a worktree)

- `bun test ./.claude/hooks/kit-match.test.ts ./.claude/hooks/rules-length.test.ts`: 40 pass, 0 fail.
- Fails by itself: with `main`'s `REVIEW.md` and `staged-path` put back, `kit-match` fails three tests (both files
  "matches the kit", and "every line in differences.json is still needed" on all four new adds). The plan audit
  showed the same for the `CLAUDE.md` line. Files put back after.
- The plan audit: its file in the pull request starts "7fff3bc FAIL: 1 important"; I1 is fixed by f415a99 (rows 5-o6
  and 5-up now carry O7 and the widened O6 to the kit and to Examples, Site and Editors), read in the diff. The
  auditor's recheck "2aa2742 PASS" is in its thread (2026-12-15 11:50 UTC), not yet on the pull request.

## Edge cases

- Leaving mid-request: nothing in the product changed; no request is made by any changed file. PASS by the diff
  (rules and docs only) and CI's `browser 1 to 10 of 10`, all green at 2aa2742.
- Slow or failed network: the same; PASS, same evidence.
- The smallest phone: no screen changed; PASS, CI's browser pieces (small phone profile) green at 2aa2742.
- WebKit: no WebKit in this container; CI's `browser 1 to 10 of 10` ran it at 2aa2742, all green.

## CI at 2aa2742 (run 49533208609, read 2026-12-15 11:57 UTC, every job ended)

`commit-authors`, `rules`, `plan`, `private-names`, `build`, `typecheck`, `lint`, `test`, `budgets`: success.
`browser 1 of 10` to `browser 10 of 10`: success, all ten. `browser-all`: success. `gate`: success. `preview` (run
49533208353): success. The second `commit-authors` and `private-names` (run 49533208244): success. None not green.

## Findings

No Important finding.

N1. UNIT: `docs/superpowers/queue.md`, row 7-fr. TAG: Nit. REQUIREMENT: findings and rows carry evidence that holds.
REASON: the row counts four late focuses ("used by all four"); the shell has six. EVIDENCE: `.focus(` inside a
`requestAnimationFrame` callback at 2aa2742: `parts/Dialog.svelte` 31, `languages/languages.ts` 108,
`navigate/navigate.ts` 128 (through `focusScreen`), 155, 189 (`askFirst`'s "no", no check) and 238 (after a save is
deleted, no check). EXPECTED: the row names all six, two with no check. FIX: the row's words only, when `queue.md`
is next touched; the row's own source test would find them anyway, so the builder is not misled for long.

N2. UNIT: #203's body. TAG: Nit. REQUIREMENT: "Report honestly" (a status is read again from its source). REASON: the
body is two commits behind its head. EVIDENCE: it says `main` b52a409 is merged in (5f4cd49 is, by 2d47fb5); it says
Graphify's index is at 69c248d (it is at 5f4cd49 today); it does not name the plan audit, its I1 or rows 5-o6 and
5-up. EXPECTED: the body matches 2aa2742. FIX: the body only, before it is marked ready.

N3. UNIT: `history.md` lines 74 and 75 ("Also LANDS IN: the pulse") and the retrospective's L7. TAG: Nit. REASON: the pulse's
prompt is the coordinator's scheduled task, outside the repo, so nothing in the diff shows the pulse reads the
Examples pin. EXPECTED: the coordinator adds it to the pulse's prompt, or the line says it is owed. FIX: none in
this pull request.

P1. UNIT: `.claude/skills/visual-check/SKILL.md` line 34. TAG: Pre-existing. REQUIREMENT: the owner's speed rule (2),
2026-12-09 14:03 UTC, and `staged-path` as #203 words it. REASON: `visual-check` still says "Do not move to the next
slice without one design round", while `staged-path` now says the next slice is planned and built meanwhile. It
clashed with the owner's rule before #203; #203 does not add it and may not fix it (a rules line outside the three
the owner approved). EXPECTED: one meaning in both skills. FIX: a line in row 5-up (the kit's `visual-check` words,
upstream, the owner's yes), `queue.md` only, in a later pull request.

## Before merge (not findings)

- The merge gate reads verdict lines from pull request comments: the plan auditor's "2aa2742 PASS" and this review's
  line are posted by the builder, under the owner's standing permission of 2026-12-09 02:22 UTC.
- When verdicts are read from audit files (the work the owner approved 2026-12-15 11:28 UTC), the plan audit file's
  first line, "7fff3bc FAIL: 1 important", would refuse this pull request. It is not in force today; if #203 is
  still open when it lands, the plan auditor rewrites that line as its recheck.
- A cherry-pick of this file moves the head; the PASS names 2aa2742. I recheck the new head in words when asked.

## For the owner (lane 3, already approved 2026-12-09 20:16 UTC, "Yes, all three")

1. `REVIEW.md` short-box lesson: each question asked both ways; every part whole inside each box that clips it.
2. `CLAUDE.md` Settings: a model at its usage limit is stood in for by Opus 5.5, same effort, until it resets.
3. `staged-path`: the next slice is planned and built meanwhile; the retrospective's lessons go into its briefs.
