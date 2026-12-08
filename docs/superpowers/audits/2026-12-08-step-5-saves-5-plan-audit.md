# Plan audit 5: roadmap step 5, saves (D3 answered, S5-1 built in parallel)

- Current task: plan audit of Framework draft #161, the diff f769c53..f754b09 only (spec, queue rows 5 and 5-t,
  `owner-rules.md`, the live-state file).
- Last commit examined: f754b09. Audit written 2026-12-08T19:52Z.
- Next step: the planner fixes I1 and I2; this auditor rechecks only that fix.
- Open decisions: none in the spec; I2 may need one owner card.

Auditor: Opus 5.5, medium, the same auditor as rounds 1 to 4. Read also: `staged-path` lines 11, 12 and 24, and
`release` line 94, and CLAUDE.md Settings (branches).

**Verdict: f754b09 FAIL: 2 important.**

## Verified (no finding)

- D3 is recorded as the owner gave it (card and typed line, 19:47 UTC) in the spec and `owner-rules.md`. Nothing
  leans on the game comparison any more: the Gauntlet's `[GOAL]` and `[OPTIONAL REFERENCES]` name the criteria
  and the mockup only. Zelda and TLOU2 are left only as the reasons given for D1's and D2's answers (lines 50 and
  79) and in D3's history line (94), not as a bar.
- The 19:48 UTC owner line is recorded. One pull request, one reviewer (Fable 5.2, medium) reading the whole pull
  request once, and at most 2 builders writing at once (limit 3) all hold.
- `features.md` is the one shared file, with a stated order (S5-1d merges S5-1c before its last rows).
- The audit 4 nit on queue row 5-t is fixed.

## Findings

### I1. Important: S5-1a's moves edit three files that other parts own

- UNIT: "Building S5-1 in parallel", rows S5-1a, S5-1c and S5-1d.
- REQUIREMENT: the section's own rule: "S5-1 is cut into four parts that own different files"; `staged-path`
  line 11: each unit row names the files it owns.
- REASON: S5-1a moves `start/host.ts` to `make-host/make-host.ts` and the `SaveRow` type to `host/host.ts`. Those
  moves must change the importers: `start/start.ts:63` (`import { makeHost } from './host.ts'`), and
  `saves-screen/saves-screen.ts` (where `SaveRow` is defined today) and `saves-screen/files.ts:2` (imports it).
  S5-1a's row does not own any of the three; `saves-screen.ts` belongs to S5-1c and `start.ts` to S5-1d. The Files
  table also gives `host/host.ts` and `make-host.ts` a `saving` store that S5-1c draws and S5-1d makes, but no row
  says who adds it to the `Host` type, nor the pause notice the navigator sets.
- EVIDENCE: `packages/shell/src/features/start/start.ts:63`; `saves-screen/files.ts:2`; `host/host.ts:5`.
- EXPECTED: every file a part writes is in its row once, in time order.
- FIX: spec text only: S5-1a also owns the import lines of `start/start.ts`, `saves-screen/saves-screen.ts` and
  `saves-screen/files.ts` for the moves (before S5-1c and S5-1d start), and adds every new `Host` member S5-1c and
  S5-1d share (`saving`, the notice, and any other), so S5-1c draws from them and S5-1d fills them.

### I2. Important: part branches with no pull request go against the branch rules

- UNIT: "Building S5-1 in parallel", first paragraph ("each part ... on its own branch ... no pull request between
  branches").
- REQUIREMENT: `staged-path` line 12: "Execution, the review and the fixes share one branch and one pull
  request"; CLAUDE.md Settings: "Branches: `main` plus branches with an open pull request, 5 at most"; `release`
  line 94 stops on more branches than the limit. Sessions cannot delete branches (the owner ran the last sweep).
- REASON: three part branches (S5-1a, S5-1b, S5-1c) are created that never have a pull request, and nothing says
  who deletes them after they are merged into the slice branch; `delete_branch_on_merge` deletes only a pull
  request's head. The owner's 19:48 UTC line allows several threads on one step but does not change these rules;
  how they meet is a rules question, so it is the owner's word, not the plan's.
- EVIDENCE: spec at f754b09, the section's first paragraph; CLAUDE.md "Settings"; `staged-path` lines 12, 24.
- EXPECTED: the spec says how part branches fit the rules, with the owner's word where it bends one.
- FIX: one owner card from the planner, with a recommendation, e.g. (a) part branches, each merged into the slice
  branch and then deleted by the owner with one CLI line the spec gives, counted in the 5-branch cap while they
  live; or (b) the parts commit in turn on the one slice branch (one writer at a time), parallel only where the
  work is not a commit (plans, tests drafted locally). Write the answer into the section.

## Nits

- None.
