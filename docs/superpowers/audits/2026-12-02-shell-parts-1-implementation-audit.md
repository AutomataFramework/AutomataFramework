- Current task: the one lane 2 review of #115 (SP-1, the shell split), at b1746a4.
- Last commit: this audit file, on `claude/project-thread-yp6v9m` (one commit on top of b1746a4).
- Next step: none for this reviewer unless a fix is pushed; then a recheck of the fix diff only.
- Open decisions: none.

# b1746a4 PASS

Implementation audit, cycle 1, of Framework #115 "Shell: counted in nine parts, each with its own line budget (SP-1,
spec and build)". Reviewer: Fable 5.2, medium, a fresh session that built none of it. Written 2026-12-02T16:15Z.
Read from `main` (b3776c6): `REVIEW.md`, `docs/superpowers/features.md`. Read at b1746a4: the spec
`docs/superpowers/specs/2026-12-02-shell-parts-design.md`, its two plan audits (PASS at efa891c), the pull request
body and the whole diff (`git diff origin/main...b1746a4`, 9 files).

No Important finding. Three notes, none blocking.

## Criteria (spec, "Acceptance criteria")

| #   | Criterion                         | How it was checked here, at b1746a4                                                                                                                                                                                                                 | Result  |
| --- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1   | Nine rows, no whole-shell row     | `bun scripts/check-line-budgets.ts` prints `shell/base` to `shell/start`, nine rows, no `shell` row; the six other rows are as on `main`. Budgets in `parts.ts` read against the spec's table one by one: 800, 550, 550, 500, 450, 2150, 750, 350, 850 | PASS    |
| 2   | A part over fails by name         | test "a shell part at its budget passes and one line more fails, by its name" and "a full part does not block its neighbour" pass                                                                                                                   | PASS    |
| 3   | No single number                  | test "every part full at once passes" passes; `budgets.shell` is gone from the script                                                                                                                                                               | PASS    |
| 4   | Every line once                   | `partRows` gives the last part `lines(src)` less the rows before it, so the sum is the old whole count by construction; tests "what is in no part..." and "the shell's rows add up to the whole" pass; printed rows sum to 5268                     | PASS    |
| 5   | A part uses only parts below it   | `expect(parts.flatMap((part) => part.features)).toEqual(layers)` fails on a feature missing, twice or out of order (read, not re-broken; the builder's three breaks are in commit f236ad6); the layer test passes on the new order                  | PASS    |
| 6   | Nothing a player or author sees   | `git diff --quiet origin/main b1746a4 -- packages/shell/src packages/shell/messages packages/shell/compiled packages/shell/package.json` exits 0, with `main` at b3776c6                                                                            | PASS    |
| 7   | Measured rows equal "Lines now"   | 691, 483, 483, 235, 339, 1562, 618, 131, 726. Only `flow` differs (618 against 617), the one line #111 added, named in the body                                                                                                                     | PASS    |
| 8   | The checks                        | run here: `pnpm lint`, `pnpm typecheck`, `pnpm knip`, `pnpm test` (570 pass, 0 fail), the budget check: all pass. CI: no check run exists on b1746a4 yet; the journeys run in the merge queue                                                       | PASS \* |

\* Local half only. The merge queue's full run is still to come, as the body says; a red run there sends it back.

## Behaviour unchanged

The diff touches two test files, one new test-side table, one root script and docs. No file under
`packages/shell/src`, no words file, no compiled file, no `package.json`, no CI workflow, no rules file. Nothing is
built or shipped from `packages/shell/tests/` or `scripts/`. The layer list holds the same 28 names as before, and
they are the 28 folders under `packages/shell/src/features` (listed and compared). `tests/lib/layers.ts` is not
changed.

## Reaches (Graphify, index at 44dce83, and the files at b1746a4)

- `scripts/check-line-budgets.ts`: `budgets` and `counts` are imported only by
  `tests/scripts/check-line-budgets.test.ts` (Graphify `file_neighbors`); matches the body. `parted` is new and has no
  outside reader.
- `packages/shell/tests/architecture.test.ts`: imports `tests/lib/layers.ts` only, now also `./parts.ts`; matches.
- Tests listed ran here: both files, 13 pass.
- Feature map: no journey is touched.

## Work in flight: will it fit

Measured by merging each head onto b1746a4 in a throwaway local state (nothing pushed), then running the budget
check. Both merges were clean.

| Part      | Budget | Now  | With #106 (e8c1123) | With #106 and #113 (56f1060) | With CB-1 too (from its spec's "Files", about) |
| --------- | ------ | ---- | ------------------- | ---------------------------- | ---------------------------------------------- |
| `base`    | 800    | 691  | 691                 | 691                          | 695                                            |
| `input`   | 500    | 235  | 311                 | 311                          | 385                                            |
| `access`  | 450    | 339  | 358                 | 358                          | 358                                            |
| `screens` | 2150   | 1562 | 1611                | 1618                         | 1945                                           |
| `flow`    | 750    | 618  | 627                 | 627                          | 630                                            |
| `debug`   | 350    | 131  | 131                 | 181                          | 181                                            |
| `start`   | 850    | 726  | 727                 | 739                          | 755                                            |

- **#106 (menu repeat) fits.** Its new file `remap/repeat.ts` sits in an existing feature, so the layer list needs
  no edit. With it merged the architecture test passes (3 of 3).
- **#113 (debug history, `?touch`) fits.** It adds no feature folder. With #106 and #113 both merged on top of
  b1746a4: every part under budget, `pnpm test` 588 pass, 0 fail.
- **CB-1 (controls banner) fits, by its plan.** `device` (about 70 lines, imports only the store library) goes after
  `remap` in part `input`; `controls-banner` (about 310) goes after `startup` and before `screens` in part
  `screens`. Read against the banner spec: `controls-banner` needs `host` (below it) and `screens/List.svelte` reads
  `keyInput` from it (above it); `touch-controls/state.ts` reads `device` (below it); `remap/capture.ts` is handed
  an `ignore` function and imports nothing new. No import goes up. The tightest part afterwards is `screens`, with
  about 205 lines of room.

## Notes (not blocking)

1. **Nit.** No test pins the nine budget numbers to the spec's table; the names are pinned, the numbers were read
   by eye here. That is fair, since a budget change is an owner card and would edit `parts.ts` alone, but a typo in
   a budget would pass every check. Fix when `parts.ts` is next touched, if wanted: nothing now.
2. **Nit.** The spec's "Work in flight" row for #106 says `flow` 626; measured 627 (the #111 line). The spec's
   opening line still says the spec merges by itself; the body says why it rides with the build. No fix needed.
3. **Note.** The queue row SP-1 reads "building"; it wants "done: Framework #115" once merged, by whoever closes
   the row.
