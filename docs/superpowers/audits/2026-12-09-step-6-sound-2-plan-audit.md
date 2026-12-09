51f378c PASS

- Current task: plan audit 2 (recheck of audit 1's findings) of step 6 Sound at 51f378c (range efc7d5d..51f378c).
- Last commit: read 51f378c on `claude/project-thread-hfhym6`; head e1176d3 adds only audit 1's file.
- Next step: none for this auditor; the plan pull request opens when a place frees.
- Open decisions: none in the plan (D1 to D3 recorded as answered).

# Plan audit 2: step 6, Sound (recheck of the fix only)

Auditor: Opus 5.5, medium, the same thread as audit 1. Read only `git diff efc7d5d 51f378c` (spec, `queue.md`,
`owner-rules.md`, the live-state file) and, for one claim, the tree at 51f378c.

## Findings of audit 1

| Finding | Fix at 51f378c | Verdict |
|---|---|---|
| I1 core `audio.spec.ts` not on WebKit | S6-1a's row, the Files table (3 lines), S6-1.1 and Reaches add `**/core/tests/features/audio/audio.spec.ts` to `tablet`'s `testMatch`; S6-1.1 says a case of today's that fails on WebKit is reported, not loosened | closed |
| I2 `features.md` collisions | each part has its own section end: c "Playing through the shell", d "Running and drawing a game", e "The page around the game"; b's rows go through c. All three sections exist at efc7d5d and their ends are many lines apart, so merges are clean | closed |
| I3 music lost on a load | criterion 2 says a game asks every step from its state; criterion 8 adds a load from another episode and Continue after a reload; criterion 23 asks every step for the room and adds a Garden save, Cave walk, load case; the test game's row asks per episode each step, not at tick 0 | closed |
| N1 parts table | the unchanged parts are listed with their counts (540/600, 366/450, 342/350, 239/300, 188/350, which match `check-line-budgets.ts` at efc7d5d) | closed |
| N2 five parts vs `gauntlet` | one line under "Building S6-1 in parallel" naming the owner's choice | closed |
| N3 criterion 17's test | `packages/2d/tests/features/run/run.spec.ts` (exists at 51f378c), on `small-phone` | closed |
| N4 live-state file | still to be deleted before the plan pull request merges | open, as planned |

## New in the fix

- Asking every step is safe against the rest of the spec: criterion 2 makes a repeat of the playing or fading-in
  track a no-op, the 0.1 s gap applies to effects only, the per-frame list holds 64 asks within criterion 12's
  budget, and in Node the bounded list keeps the newest 256, so state hashes and replays are untouched.
- D2 and D3 are written in as answered (02:22 UTC) in the spec, `queue.md` and two `owner-rules.md` lines, consistent
  with what each card recommended. This auditor did not see the cards; the coordinator's record is the source.

## Edge cases

The four from audit 1 stand, and "leaves mid-request" now also covers a load and a Continue (criteria 8 and 23).
Safari's engine is now met for core's sound (I1).

## Verdict

51f378c PASS. It holds for e1176d3, which adds only audit 1's file and changes nothing in the plan.
