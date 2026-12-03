- Current task: the one review of #130 (KIT-a and KIT-p hooks) at b9a888a, against `docs/superpowers/plans/2026-12-03-kit-hooks-plan.md`.
- Last commit: b9a888a (the pull request's head, read 2026-12-03 01:26 UTC)
- Next step: none for this reviewer; the builder posts the verdict line and syncs the pull request body to the plan file.
- Open decisions: none.

# Implementation audit: KIT-a and KIT-p hooks (#130), cycle 1

b9a888a PASS

Reviewer: Fable 5.2, medium, a fresh session. Lane 3. Source of truth: the plan file at b9a888a (plan audit
`6e480ae PASS`); the pull request body still holds the cycle 1 plan and was not used (N1). `REVIEW.md` read from
`main` 39f0d69. No Important finding; six Nits and two notes.

## What ran, at b9a888a

| Check | Result |
|---|---|
| `bun test ./.claude/hooks/` | 83 pass, 0 fail, 3 files (rules length included) |
| `pnpm lint` | clean, 414 files formatted |
| `pnpm typecheck` | no type errors in 307 files; svelte-check 0 errors |
| Mutation: the ready-and-merge link check taken out of `gateChecks` | 2 tests fail (the `gh pr view` route and the REST route) |
| Mutation: `planAudit` accepts any verdict, a FAIL too | 1 test fails (the PASS-then-FAIL case) |
| Mutation: an unreadable pull request lets the edit through | 1 test fails (case 3 of the edit test, both the `gh pr edit` and the tool run) |
| Mutation: a line that only holds the marker counts (`includes`) | 1 test fails (the mid-line mention) |
| Live, the real `rules.json` (observe), the hook fed `gh pr ready 130` | read #130 over REST; `prFlow` refused (no PASS on b9a888a yet); observed `planAudit`, naming the plan file |
| Live, the hook fed `gh pr edit 130 --body 'no link line here'` | `prBody` refused; observed `previewLink` "This edit drops the playable preview link line" |

The mutations were made in the working tree and taken back out (`git status` clean after). The live runs sent nothing
to GitHub: the hook only reads. CI on b9a888a, read 01:25 UTC: `rules`, `test`, `lint`, `typecheck`, `build`,
`budgets`, `plan`, `preview`, `commit-authors`, `private-names` and browser pieces 1, 4 and 6 green; browser pieces
2, 3 and 5 still running. The merge needs them green; this verdict does not stand in for them.

## Acceptance criteria (plan file)

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Edit that drops the line is refused; kept, it passes; the tool too | Met | `previewLinkEdit` (`rules.mjs` L355); the edit test, run for `gh pr edit` and `update_pull_request` |
| 2 | No line on GitHub yet: no refusal, with or without the line | Met | same test, case 2 |
| 3 | Unreadable: the edit is refused | Met, on the builder's reading (below) | same test, case 3; the mutation above |
| 4 | Create is not checked | Met | `createChecks` unchanged; test case 4 |
| 5 | Ready and merge refused with no line, both routes, with the four-part text | Met | `previewLinkCheck` in `gateChecks`; both tests; the text is asserted on the `gh pr view` route |
| 6 | A mid-line mention is not the line | Met | `hasLinkLine` uses `trimEnd().endsWith`, the same test as `bodyWithLink` in `scripts/preview.ts` L42 |
| 7 | `planAudit` in lane 1: none or FAIL refused, PASS through, no plan file not refused | Met | the `planAudit` test and the REST test |
| 8 | No marker: no refusal on edit, ready or merge | Met | test, `config({ previewLink: { marker: '' } })` |
| 9 | Marker drift fails a test | Met | the test imports `bodyMarker`; the import ran here with no side effect |
| 10 | Both checks in `observe` | Met | `rules.json` L62 to L72 |
| 11 | `preview.yml`: header comment only | Met | the diff is 3 comment lines for 1; no step, trigger or permission moves |
| 12 | `release` names both checks and the failed-preview rule, within 200 rows | Met | the four swaps of step 7, exactly; `rules-length.test.ts` passes |
| 13 | Four queue rows; KIT-switch names its evidence and its date rule | Met | `queue.md`: KIT-switch, KIT-ex, KIT-site, REST body edits |
| 14 | Hook tests, lint and typecheck pass | Met | the table above |

## The reading of criterion 3

Criterion 3 says a body edit is refused when the pull request cannot be read. The code reads GitHub only when the new
body has no link line, so an edit that keeps a line goes through even when GitHub cannot be read.

**Accepted.** Three reasons:

1. The plan says so itself. Step 2: "When the new body has the line, no drop is possible, so GitHub is read only when
   it has none." Step 5's third test case is the one built. The criterion is the short form of step 1; step 2 bounds it.
2. The check's one job on an edit is "do not drop the line". A new body that holds a line cannot drop one whatever
   GitHub holds, so the read could change no answer. Refusing there would be a false block, and every edit would pay
   up to five GitHub reads for nothing.
3. What it leaves open is not new: with GitHub unreadable, a body carrying a hand-written line passes. Criterion 2
   already lets that same body through when GitHub is readable and has no line, and the plan's "Known limit" owns it.

The wording is N6.

## Reaches

Graphify, Framework, index 39f0d69 (`main`, which is the head's merge base): `readPr` has one caller on `main`,
`gateChecks`; `gateChecks` has three, `apiChecks`, `bashChecks`, `mcpChecks`. That matches the plan file's `## Reaches`,
which also names `readPr`'s new callers. No exported symbol changed: `hasLinkLine`, `previewLinkCheck` and
`previewLinkEdit` are new and private. `bodyMarker` gains one reader, the new test (by search; Graphify does not hold
the constant). The tests listed ran. The feature map: no journey or screen is touched.

## Standing rules

All seven commits are authored by McThayDT with the right address, and each carries a `Checked:` line. No Claude
co-author, session or "Generated" line. The live-state file is gone at the head. The merge of `main` in b9a888a is
clean: `queue.md` differs from `main` only by the two status cells and the four new rows. The owner's yes is recorded
(`owner-rules.md`, 2026-12-03 01:08 UTC).

## Findings

**N1 (Nit, do it before the merge). The pull request body is the cycle 1 plan.**
UNIT: the body of #130. REQUIREMENT: `review` and `REVIEW.md` read the criteria and `## Reaches` from the body.
REASON: the body says every body edit with no link line is refused and has 8 criteria; its `## Reaches` leaves out
`readPr`'s new callers, `preview.yml` and `scripts/preview.ts`. EVIDENCE: the body read from GitHub at 01:22 UTC against
the plan file; commit 6e480ae says the body could not be edited from the builder's session. EXPECTED: the body is the
plan file's text. FIX: replace the body with the plan file, keeping the link line the job wrote and the last line.
Touches the body only; the head does not move, so this verdict stands.

**N2 (Nit). The `planAudit` refusal asks for the wrong thing on a pull request that also holds code.**
UNIT: `rules.mjs` L407. REASON: the text says "it needs its plan audit's PASS naming b9a888a". On #130 the plan audit
passed at 6e480ae and the plan has not changed; what the check wants is any trusted PASS that covers the head, here
the review's. A session may send an unchanged plan back to its auditor. EVIDENCE: the live run above. EXPECTED: the
text says a PASS naming the head, from the plan audit or the review that covers it. FIX: the string and its test.

**N3 (Nit). The REST tests are thinner than criteria 5 and 7 read.**
UNIT: `rules.test.ts` L470. REASON: over REST, `previewLink` is tried with `gh pr ready` only and `planAudit` with
`gh pr merge` only, and the refusals are not checked for the check's name. Both commands share `gateChecks`, and the
mutations show both checks are caught on REST, so nothing is unguarded today. FIX: assert the name, and run both
commands, when the file is next touched.

**N4 (Nit). The off switch is tested for `gh pr edit`, ready and merge, not for the `update_pull_request` tool.**
UNIT: `rules.test.ts` L427. Same function, one more line when the file is next touched.

**N5 (Nit). An edit with no link line reads the whole pull request to see its body.**
UNIT: `previewLinkEdit`, through `readPr`. REASON: over REST that is the pull request plus every page of comments,
reviews and files, and `readPr` gives null if any of the three fails, which would refuse an edit for a failed comment
read once enforced. The plan chose `readPr` on purpose (step 1), so this is not a gap. FIX, if the KIT-switch table
shows such a refusal: a body-only read.

**N6 (Nit). Criterion 3 is wider than the plan's own step 2.**
UNIT: the plan file, criterion 3. FIX: "a body edit with no link line is refused" when the body is synced (N1).

**Note 1, for the KIT-switch row.** The preview job runs on open, push, reopen and ready, not on a body edit. If a
session's edit lands just after the job read the body and before it wrote, the line is lost until the next push, and
"wait for its run" will not bring it back; a push does. The edit check narrows this to the moment between the hook's
read and the write. Count it as a true refusal with a known cure, not a false one.

**Note 2.** The owner-rules line of 01:08 UTC names `docs/superpowers/specs/` only; the check also covers
`docs/superpowers/plans/`, as queue row KIT-a ("a spec or plan") and the plan say. No change needed.

## Verdict

b9a888a PASS: all 14 criteria are met, the builder's reading of criterion 3 is the plan's own, and the tests fail when
each check is broken. Six Nits, none blocking; N1 (sync the body) should be done before the merge.
