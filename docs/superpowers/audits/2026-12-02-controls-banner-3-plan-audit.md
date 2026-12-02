- Current task: recheck of the owner's answers written into the controls banner spec (Framework #112)
- Last commit: 98ea864 (the commit read)
- Next step: none; lane 1, merges on green
- Open decisions: none in this spec (D1 and D2 answered)

# Plan audit 3 (recheck): the controls banner, the owner's answers

**98ea864 PASS**

Reads only #112's diff against `main` (`98ea864`, one commit: the spec, `queue.md`, `owner-rules.md`). Auditor:
Opus 5.5, medium, the same thread as audits 1 and 2.

## Checked

- D1: the spec keeps 5300 everywhere it named the budget: the decisions section, criterion 16, the Units row, the
  Files row (`check-line-budgets.ts`, no change, 0 lines) and Task 1 (title, Files and step no longer touch the
  budget). Measured at `98ea864`: `bun scripts/check-line-budgets.ts` gives shell 5267 of 5300, as the spec says.
  The split's branch `claude/project-thread-nxarzy` exists on the remote (`4de079f`).
- D2: three slides was already the plan's shape; the four-slide section is now headed "not chosen, kept as a record"
  and says nothing below is built. No other part of the spec depended on the choice.
- Queue row CB-1: waits on the shell split; #107, #104, D1 and D2 are listed as met. It matches the Units table.
- `owner-rules.md`: three dated lines, one per instruction, matching the spec's D1 and D2 text and times. The owner's
  words are taken from the pull request; this auditor did not see the cards.

## Findings

- Nit: line 8 still says the build waits "on other work (Framework #104) and on two owner decisions (below)". Both
  are met; it now waits on the shell split. Fix when the file is next touched.
- Nit: the Files row says "the split shell sets its own" limit, while D1 says the limit stays 5300. If the split may
  give its parts their own budgets, say so in D1; otherwise drop "sets its own".

No Important finding.
