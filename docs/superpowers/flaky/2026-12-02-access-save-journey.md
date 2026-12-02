# `access.spec.ts` criterion 7 (a save comes back after a reload) failed once on the small phone

Cause: not found yet. The run's error was not kept (the next run cleared `test-results/`), so none of the four (race
condition, leaked state, network dependency, randomness) is named yet. The journey now passes through the new
start-up questions after its reload (`reopened`), so a race between the sideways prompt and the first tap after the
reload is the first suspect.

- Seen: local run on branch `claude/project-thread-l3pvyt` (#68) after merging main 350fd90, `[small-phone]`,
  `--workers=3`, 2026-12-02: 1 failed, 86 passed, 6 skipped.
- Green: the same test alone 3 times, and with `page.spec.ts` under four workers twice, and the whole shell set again
  under three workers. Never retried to green in CI.
- Next: the flake-fixer runs it 20 times; keep the error context this time.
