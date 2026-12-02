- Current task: recheck of plan audit 1's findings on the shell split spec, at efa891c.
- Last commit: this audit file, on `claude/project-thread-h41sb3`.
- Next step: none for this auditor; SP-1's build waits on the owner's P1 pick and the spec's merge.
- Open decisions: owner card P1 (parts inside one package, recommended; or separate npm packages) is still open.

# efa891c PASS

Plan audit, cycle 2: a recheck of the fix only (`git diff 4de079f efa891c`: the spec and `queue.md`). Same auditor as
cycle 1 (Opus 5.5, medium). Written 2026-12-02T15:52Z.

| Finding (cycle 1)                                      | Fix at efa891c                                                                                                                                                                                                                                       | Result |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1, Important: "Keep 5300" (15:46 UTC) not reconciled   | "Open product decisions" cites the 15:46 answer, says 6950 is not covered by it, and that only the owner's pick of "parts" on P1 (whose option names 6950) allows the build; the stale "closed by P1" lines are gone; SP-1's queue row says the same | fixed  |
| 2, Important: `controls-banner` placed above `screens` | the CB-1 row places it after `startup` and before `screens`, in the layer list and in part `screens`, with the reason (`List.svelte` imports `keyInput`; it needs `View` from `host`)                                                                | fixed  |
| 3, Nit: `lib/` in `start`                              | Task 1's `parts.ts` comment says `lib/` is counted in `start` though every part may use it; "two type files, 10 lines" checked (`css.d.ts`, `svelte.d.ts`)                                                                                           | fixed  |
| 4, Nit: no `pnpm knip` step                            | Task 2's last step runs `pnpm knip`                                                                                                                                                                                                                  | fixed  |

Nit, new and left to the builder: criterion 8 still lists `pnpm lint`, `pnpm typecheck`, `pnpm test` without `pnpm
knip`; Task 2 runs it, so nothing is lost.

The parts table, the budgets and the tasks are unchanged by the fix, so cycle 1's measured checks (layer order, line
counts at 4de079f and at #106 e8c1123) still hold.
