4a86bb3 PASS

- Current task: recheck Framework #228 at 4a86bb3 (I1 fix, plus 62accb9 and 7a11c9c, new since round 1).
- Last commit: this recheck, on `claude/project-thread-3381ek` (on top of cc6d694, the round 1 audit).
- Next step: none for the reviewer; the builder cherry-picks this and merges.
- Open decisions: none.

# Review: game screens roadmap rows (#228), round 1

Reviewer: Opus 5.5, medium (owner 2026-12-16 02:32 UTC: Opus for small doc reviews). Lane 1, docs only.
Read: `REVIEW.md` from `main`, the pull request body, `git diff main...f23e2d1` (`queue.md`, `owner-rules.md`),
the owner's messages of 02:32, 02:35, 02:38, 02:40 and 02:42 UTC 2026-12-16. Graphify (index 3308987): core
haptics exists (`packages/core/src/features/haptics/buzz.ts`), so 14-t2's "through core's haptics" names real code.

## Owner's words against the rows

| Owner ask | Where | Result |
|---|---|---|
| Minimap, full map | 14-map (a), (b) | PASS |
| Objective markers + current objective text | 14-goal | PASS |
| "Add all": compass, notices, damage direction + hit markers, tutorial prompts, shop + crafting, fast travel, cutscene skip/pause + subtitles, accessibility extras | 17-compass, 14-notice, 14-hits, 14-tips, 14-shop, 14-map (c), 20-q, 14-access | PASS |
| Context-sensitive UI | 14-select (c), each HUD row says when it shows; owner-rules 02:35 line | PASS |
| Stats + in-game achievements screen | 14-stats; 02:35 line reverses the 02:25 skip | PASS |
| Pause (general) apart from Select (game-specific: journal and the like) | 14-select (a), (b); 14-journal and 14-inv moved under Select | PASS |
| Skill tree | 14-skilltree, a Select tab | PASS |
| Rumble; loading tips + art; credits + New Game+; equipment | 14-t2 addition; 9-t + 14-load; 14-t1 part 18 + 14-ngplus; 14-equip | PASS |
| Order check and FigureBuilderV2 / EnvironmentBuilderV2 (02:42 UTC) | not in f23e2d1 | not judged here; the coordinator said the builder may push the order check later |

Each new or changed row has five columns; the owner-rules lines are dated and quote the owner.

## Findings

### I1. Important: several new rows' "Waits on" miss rows they build on

- UNIT: `docs/superpowers/queue.md`, rows 14-journal, 14-inv, 14-goal, 14-map, 14-stats.
- REQUIREMENT: the queue's own contract (top of `queue.md`): the coordinator "starts the next item whose wait is met".
  A wait that leaves out a row the work builds on lets that work start before its base exists.
- REASON: rows now say they build on rows their wait does not name.
- EVIDENCE:
  - 14-journal: "a tab of the Select menu (14-select)"; waits on "step 13a, 10a-events and 14-talk", no 14-select.
  - 14-inv: "(a) a full inventory screen, a tab of the Select menu (14-select)"; waits on "step 13a and 10a-events".
  - 14-select itself says it is "built in step 14 before its other new screens", which these two waits do not carry.
  - 14-goal: goals "both from 14-t1's goals (part 52)"; waits on "14-select and 10a-events", no 14-t1.
  - 14-map (c): fast travel "with the level fade of 14-t1 (part 20)"; waits on "14-select and 11-scene", no 14-t1.
  - 14-stats: counts "deaths, part 46" (14-t1); waits on "14-select and 14-notice", no 14-t1.
- EXPECTED: every row's wait names each row it says it builds on.
- FIX: add 14-select to the waits of 14-journal and 14-inv, and 14-t1 to those of 14-goal, 14-map and 14-stats (or
  reword the row so it no longer depends on that row). Only `docs/superpowers/queue.md`, Waits on column.

### N1. Nit: 14-inv (b) reads broken

"a quick wheel, with no tabs of its own (review nit 1 of #226: the mockup draws both, to show which has tabs) held in
play to pick" puts a review note in the middle of the sentence. Expected: the sentence reads straight, the note at its end.

### N2. Nit: who builds subtitles

14-talk ends "Spoken lines show as subtitles that name the speaker (14-access)", while 14-access waits on 14-talk and
says its subtitles are "used by 14-talk". Read alone, 14-talk seems to own subtitles. Expected: 14-talk says 14-access
adds them later, or drops the sentence (14-access already says it).

### N3. Nit: the 02:38 owner-rules line quotes a question

"thoughts on adding a skill tree as well?" is a question, and the line reads as if it authorized the row. If the owner
said yes afterwards, quote that; otherwise note the coordinator queued it as a proposal the owner can drop.

### Note (no tag)

Step 14 now carries about twenty rows. The owner's 02:42 UTC ask to check the order after all these additions is the
place to judge whether step 14 should split; not a finding against this diff.

## Edge cases

Docs-only change: no screen, request or device is touched.
- Leaving mid-request: not applicable, no code. PASS (n/a).
- Slow or failed network: not applicable, no code. PASS (n/a).
- Smallest phone: not applicable, no screen changed. PASS (n/a).
- WebKit: not applicable, no screen changed; the browser jobs were skipped by the sized run. PASS (n/a).

## CI at f23e2d1

All jobs ended. success: gate, preview, private-names (x2), plan, commit-authors (x2), rules. skipped (docs-only sized
run): build, budgets, browser pieces, browser-all, test, typecheck, lint. None failed.

## Recheck at 4a86bb3

Old line 1: `f23e2d1 FAIL: 1 important`. Read: `git diff f23e2d1 4a86bb3` (commits 62accb9, 7a11c9c, 5f0a6e1 = this
audit's round 1, 4a86bb3). The builder asked for 62accb9 and 7a11c9c to be reviewed here too, so they are.

### The fix (4a86bb3)

- I1: PASS. 14-journal and 14-inv now wait on 14-select; 14-goal, 14-map and 14-stats now also wait on 14-t1. Only the
  Waits on column changed for I1.
- N1: fixed (14-inv (b) reads straight, the #226 note at the sentence's end). N2: fixed ("Subtitles that name the
  speaker come later, with 14-access (d)"). N3: fixed (the 02:38 line quotes the whole message and says it was a
  question, queued on the coordinator's reading, the owner can drop it).

### New since round 1 (62accb9, 7a11c9c)

- 14-director (part 64 moved up from 20-t, owner 02:42 UTC): one sequence system on 10a-events' conditions; 20-t now
  plays cutscenes as 14-director's lists and adds camera steps; part 65 (the pause holders) moved to 14-select and
  20-t points there. No second rule or pause system (DRY). PASS.
- Order check: step 14 splits into 14 (game pieces), 14a (Select menu and screens, 14-select first), 14b (story) and
  14c (the 2D test game, last, as before); every moved row's waits still point backwards (14a waits on 14, 14b on 14a,
  14c on 14b, Pre-15 on 14c; 17-compass waits on 14-goal and 14-map). The 2D batch heading says 11 to 14c. PASS.
- 14-sounddir (owner 02:44 UTC): the existing caption side arrow is named (`access/Captions.svelte`, checked), and the
  claim "no panning in core `audio/` or shell `sound/`" holds for those two folders. PASS, with N6 below.
- 9-rn N9: `packages/core/src/features/content/load.ts:277` reads `id in loaded.files` (checked at main), and line 53
  already uses `Object.hasOwn`, as the row says. PASS.
- owner-rules: two new dated lines (02:42, 02:44) quote the owner. PASS.

### New nits (non-blocking)

- N4. Stale pointers to 20-t for the sequence system: 10a-events still says "the scene director (20-t)" and "Reuse
  this in 14-t2 and 20-t", and 15-scene says "named sequence actions (20-t)". Expected: 14-director. Fix when
  `queue.md` is next touched.
- N5. Rows moved into 14a and 14b still say "built in step 14" (14-select, 14-inv, 14-journal, 14-talk, 14-map,
  14-goal); and 14-director waits only on 14-talk though it holds the pause through 14-select (covered by step 14b
  waiting on 14a). Expected: "built in step 14a/14b"; fix when next touched.
- N6. 14-sounddir: shell `access/tones.ts` already pans caption tones with a `StereoPanner` (lines 25 to 27). The
  row's spec should reuse or replace it, not add a second panning path (DRY).

### Note for the builder's report

The step 14 split is "proposed in this pull request"; it is a lane 1 doc and merges on green, so tell the owner in
the result that step 14 now runs as 14, 14a, 14b and 14c, so they can say no.

### CI at 4a86bb3

All jobs ended. success: gate, rules, plan, preview, private-names (x2), commit-authors (x2). skipped (docs-only
sized run): build, budgets, browser pieces, browser-all, test, typecheck, lint. cancelled: one private-names and one
commit-authors in run 49704345123, superseded by run 49704361845, where both passed. None failed.
