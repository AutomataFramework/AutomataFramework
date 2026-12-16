69d84cb PASS

- Current task: review Framework #226 (queue rows and owner-rules lines for the owner's picks from the old Cabaret plan).
- Last commit: 69d84cb (the pull request's head, the commit reviewed).
- Next step: none; the builder cherry-picks this file.
- Open decisions: none.

# Cabaret picks, implementation audit 1

Reviewer: Fable 5.2, medium. Lane 1 (docs only), a light review. Commit reviewed: 69d84cbb6985b6e5991e7deca0bd24013119b431, against `main` at 6df527b.

## What was read

- The diff of #226: `docs/superpowers/queue.md` (+8, -3) and `docs/superpowers/owner-rules.md` (+2). No other file changes; the live-state file is gone at the head.
- The owner's words of 2026-12-16 02:25 UTC: "let's have that screen where you get to see all of the dialogue said thus far too", "I also think Inventory should be split between full inventory screen and quick wheel inventory as well with tabs", then "yes".
- The pull request body's six acceptance criteria.

## Criteria

| Criterion | Result | Evidence |
|---|---|---|
| 10a-events widened into the one rule manager | PASS | Row keeps its old words and adds (a) facts in the state, (b) most specific wins, (c) once, every time, cooldown in ticks, (d) code or JSON checked by `automata check`, (e) the `?debug` list; keeps its own spec |
| 10-skills and 10-safe are their own rows beside step 10 | PASS | Both rows wait on "step 10's spec merged" and say step 10's spec is not reopened |
| 14-talk, 14-journal, 14-inv added, each a mockup first | PASS | Journal has Goals, Found and Talk tabs, Talk being every line said so far, kept in the save; inventory is a full screen with tabs plus a quick wheel; each row says mockup first |
| 14-t1 (parts 52, 68) and 20-t point at 10a-events | PASS | Both rows name 10a-events and "never a second rule system"; part 69 moved from 20-t to 14-talk |
| Two dated owner-rules lines | PASS | Both lines are dated 2026-12-16 02:25 UTC and quote the owner word for word |
| Existing rows kept, five columns each | PASS | The three changed rows only gain text; every new or changed row has five cells and no stray bar |

Other checks: both commits are authored and committed by McThayDT with a `Checked:` line and no Claude lines. The files the new rows name are on `main`: `.github/workflows/fresh-agent.yml`, `fresh-agent/slice0.txt`, and `guardPage` in `packages/shell/src/features/page/guard.ts`. No tests apply to a docs-only change.

## Findings

No Important findings.

UNIT: `queue.md` row 14-inv. TAG: Nit. REQUIREMENT: the owner's words "full inventory screen and quick wheel inventory as well with tabs". REASON: "with tabs" can be read as tabs on the full screen only (as the row has it) or on the quick wheel too. EVIDENCE: the row gives tabs to (a) only. EXPECTED: the mockup settles it. FIX: when the row is next touched, have the mockup show the wheel with and without tabs; `queue.md` only.

UNIT: `queue.md` row 14-talk. TAG: Nit. REQUIREMENT: a row's wait column names what it needs. REASON: the row says talking is one of 14-t2's actions, but its wait column does not name 14-t2. EVIDENCE: wait column reads "step 13a and 10a-events". EXPECTED: 14-t2 named, or the row says it can land first. FIX: one phrase in the wait column; `queue.md` only.

UNIT: `queue.md` row 10a-events. TAG: Nit. REQUIREMENT: consistency inside the queue. REASON: it says "goals (14-journal)" read the rules, but goals are built in 14-t1 (part 52) and only shown in 14-journal. EVIDENCE: 14-t1's new sentence says goals are "built on 10a-events' rules". EXPECTED: "goals (14-t1, part 52)". FIX: one phrase; `queue.md` only.

UNIT: `owner-rules.md` first new line. TAG: Nit. REQUIREMENT: the record of what was not queued. REASON: the list of what is not queued is shorter than the thread's (a day and night clock and a cheat overlay were also left out). EVIDENCE: the line ends at "achievements". EXPECTED: the full list, or "among others". FIX: one phrase; `owner-rules.md` only.
