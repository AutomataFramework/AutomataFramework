f23e2d1 FAIL: 1 important

- Current task: review Framework #228 (game screens and HUD roadmap rows), head f23e2d1.
- Last commit: this audit, on `claude/project-thread-3381ek` (based on f23e2d1, so it cherry-picks cleanly).
- Next step: the builder fixes I1; this reviewer rechecks only the fix.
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
