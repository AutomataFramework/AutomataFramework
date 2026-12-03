<!-- claude-projects-attribution: {"github_login":"mcthaydt"} -->
_Requested by **Twacklepif** · [project thread](https://claude.ai/code/project/chan_01UBCuETUjmCL43V6ULyY9sN?thread=cmsg_01UBCuETUjmCL43V6ULyY9sNVYwXLFjuMuYCmEhbRgLgGH)_

**[Play the test game for this pull request](https://pr-130-automata-framework-preview.ruken-beta.workers.dev)** <!-- automata-preview-link -->

Queue rows KIT-a and KIT-p (kit audit 2026-12-02). The owner said yes to both hook changes on 2026-12-03 at 01:08 UTC ("yes", recorded in `docs/superpowers/owner-rules.md`).

- KIT-a: #86 (a plan) merged with only `b054436 FAIL: 3 important`. A spec or plan pull request now cannot go ready or merge without a plan audit PASS on its head.
- KIT-p: #83 and #127 merged with no preview link line. Every pull request now needs the line the preview job writes before it goes ready or merges, hook-only pull requests too.

## Plan

Plan, cycle 2: written on Fable 5.2, medium (plan writer, CLAUDE.md Settings), after the plan audit `24b6b9b FAIL: 4 important` (`docs/superpowers/audits/2026-12-03-kit-hooks-1-plan-audit.md`). Each change names the finding it answers. The code on this branch at 5d6fbd3 follows the first plan; the builder brings it to this one.

**Scope (I4).** This pull request covers the Framework repo only: each repo runs its own hooks, so Examples and Site stay unchecked until their own rows (step 8). Editors is not in queue row KIT-p and is not touched.

**The new contract (I3).** Today `preview.yml` says "a preview that fails to upload never blocks a merge". With `previewLink` enforced that is no longer true, on purpose (owner rule: a playable link on every pull request, never deprioritized): a pull request whose preview job did not write its line cannot go ready or merge through a session. When the preview fails, the session fixes the preview and reports it; it never writes the link line by hand. A pull request from a fork gets no preview (`preview.yml`, the job's `if:`), so a session cannot mark it ready or merge it: its change comes in through a branch in this repo.

1. **`previewLink`** (KIT-p), in `rules.json`: `{ "mode": "observe", "marker": "<!-- automata-preview-link -->" }`. A body "has the line" when one of its lines ends with the marker (the shape `scripts/preview.ts` `bodyWithLink` writes and finds). No marker set means the check is off (a repo with no previews, and the kit default). It runs in two places:
   - **Ready and merge** (`gateChecks`, the body it already reads from GitHub through `readPr`): refused when the body has no line.
   - **A body edit** (`gh pr edit` with a body, the GitHub tool `update_pull_request` with a body) (I2): refused only when the edit would drop the line, that is, the body on GitHub now has the line and the new body does not. The GitHub body is read through `readPr` (`gh pr view`, else REST); when neither can read it, the edit is refused, as `gateChecks` does. An edit of a pull request whose GitHub body has no line yet (just opened, the job still running, the job failed) is never refused by `previewLink`.
   - **Not on create**: the preview job adds the line after the pull request opens (`preview.yml`, `opened`).
2. **Refusal texts** (I3, N2), plain words, one for each place:
   - Edit: "This edit drops the playable preview link line (the line ending with `<marker>`). Start from the body on GitHub now and leave that line as it is." (Plan audit 2 nit: "copy that line" read as writing it by hand.) When the new body has the line, no drop is possible, so GitHub is read only when it has none.
   - Ready and merge: "The pull request body has no playable preview link line yet. The preview job writes it: wait for its run. If the run failed, fix the preview and report it; never write the line by hand. If you pasted the preview link into the body yourself, remove it and push again, so the job can add its line."
   The last sentence is N2: `bodyWithLink` gives null when the body already holds the link without the marker, so the job never adds its line to that body.
3. **`planAudit`** (KIT-a), in `rules.json`: `{ "mode": "observe", "paths": ["docs/superpowers/specs/**", "docs/superpowers/plans/**"] }`. On ready and merge, a pull request whose changed files match needs the newest trusted verdict that covers its head (same rule as `prFlow`: notes-only commits and clean merges of `main` carry it) to be a PASS, **in every lane**. Today a lane 1 spec skips `prFlow`, which is how #86 merged. The verdict lookup is one `newestVerdict` helper that `prFlow` and `planAudit` share. Unchanged from cycle 1 (the audit: "the right reuse").
4. Both start in **observe**, as `release` ("The hooks") says: a new check watches for one day, then blocks.
5. **Tests first**, in `.claude/hooks/rules.test.ts`: for each check, one case it refuses and one it lets through, on both the `gh pr view` and REST routes; for the edit, three cases (GitHub body has the line and the new body drops it: refused; GitHub body has no line: let through; GitHub body cannot be read: refused). `GOOD_BODY` gains the link line, so the other cases keep passing with every check enforced. **Marker test (N1):** one case imports `bodyMarker` from `scripts/preview.ts` and expects `rules.json` `previewLink.marker` to equal it, so the two cannot drift apart (the import is safe: the script only runs under `import.meta.main`).
6. **`preview.yml` header (I3).** The sentence "It is not part of `gate`: a preview that fails to upload never blocks a merge." becomes: "It is not part of `gate`, but the hooks refuse marking ready or merging a pull request whose text has no link line (`previewLink`), so a failed preview blocks the merge: the session fixes the preview and reports it, and never writes the line by hand." Comment lines only; no step, trigger or permission changes. A CI workflow file is lane 3, under the same owner's yes for KIT-p.
7. **`release`, "The hooks" (I1, I3).** The paragraph names the two checks and the failed-preview rule, and stays within the limit by trimming words in the same paragraph (line 31). Four exact swaps:
   - "`## Reaches`, the last line)" becomes "`## Reaches`, the last line, the preview link line)".
   - "before a lane 2 or 3 merge, the `Checked:`" becomes "before a lane 2 or 3 merge, a plan audit's PASS before a spec or plan merges, the `Checked:`".
   - " and the flaky cap, and it refuses a merge whose changed pictures have no recorded approval. Each" becomes " and the flaky cap. Each". Nothing is lost: line 86 of `release` already says "The hooks refuse a merge whose changed pictures have no recorded approval."
   - "The Stop hook lets go when the platform says a stop hook is already active (`stop_hook_active`): that is the platform's loop guard, not a way past a blocking hook." becomes "A failed preview is fixed and reported; its link line is never written by hand. The Stop hook lets go on the platform's loop guard (`stop_hook_active`), not a way past a blocking hook."
   Measured with the test's own `rows()` on `main` 39f0d69 with the four swaps applied: line 31 goes from 1173 to 1194 characters (10 rows of 120, as before), and the file stays at 200 rows of 200. No other line of `release` changes.
8. **Queue rows** in `docs/superpowers/queue.md` on this branch (the builder writes them for the coordinator and says so in the commit):
   - **KIT-switch (N3):** set `planAudit` and `previewLink` to `enforce`, one day after this pull request merges. Lane 3 (hooks), waits on this merge plus one day. Its evidence is named, because the observe log (`.git/rules-observe.jsonl`) is emptied at every PostToolUse and lives in one container: the row's session lists every Framework pull request opened or merged since this one merged, read from GitHub, and for each one writes in its own pull request body whether the body has the link line and, where it changes a spec or plan, whether the newest trusted verdict on its head is a PASS. It switches only when every would-be refusal in that table is a true one; a false one is fixed first.
   - **KIT-ex (I4):** the same two checks in Examples (`.claude/hooks/`, its own `scripts/preview.ts` marker), lane 3, under the same owner's yes, waits on this pull request merged.
   - **KIT-site (I4):** the same two checks in Site, lane 3, under the same owner's yes, waits on this pull request merged.
   - **REST body edits (the audit's P1, pre-existing, not fixed here):** `gh api repos/.../pulls/<n> -X PATCH -f body=...` meets only `bypassFlags` (observe), so `prBody` and the edit check never see it. One row beside the GraphQL gating row, lane 3.
   Rows KIT-a and KIT-p keep their "building" status until the merge.

**Known limit.** The hook can tell that a line ends with the marker, not who wrote it. "Never write the line by hand" is a rule a session follows (the refusal text and `release` say it), not something this check proves.

## Acceptance criteria

1. Edit, drop: with the GitHub body holding a line that ends with `<!-- automata-preview-link -->`, `gh pr edit <n> --body-file` with a body that has no such line is refused with `previewLink` when enforced; with the line kept, it passes. The GitHub tool `update_pull_request` with a body: the same.
2. Edit, no line yet: with the GitHub body holding no such line, the same edits are not refused by `previewLink`, with or without the line in the new body.
3. Edit, unreadable: when neither `gh pr view` nor REST can read the pull request, a body edit is refused with `previewLink` when enforced.
4. `gh pr create --draft` with no link line is not refused by `previewLink`.
5. `gh pr ready` and `gh pr merge --merge` on a pull request whose body has no link line are refused with `previewLink`, on both the `gh pr view` and REST routes. The refusal text says to wait for the preview job, to fix and report a failed preview, never to write the line by hand, and to remove a pasted link and push again.
6. A text that only mentions the marker mid-line does not count as the line.
7. `gh pr ready` and `gh pr merge --merge` on a lane 1 pull request that changes `docs/superpowers/specs/x.md` are refused with `planAudit` with no verdict, or a FAIL as the newest verdict on the head; a trusted PASS covering the head lets it through. A lane 1 pull request with no spec or plan file is not refused.
8. With no `previewLink.marker` set, no `previewLink` refusal, on edit, ready or merge.
9. A test fails when `rules.json` `previewLink.marker` differs from `bodyMarker` in `scripts/preview.ts`.
10. `rules.json` has both checks in `observe`.
11. `preview.yml` differs from `main` only in its header comment, which now says a failed preview blocks the merge and what the session does.
12. `release` names both checks and the failed-preview rule in "The hooks", and `rules-length.test.ts` passes with `release` at 200 rows or fewer.
13. `docs/superpowers/queue.md` has the four rows of step 8; the KIT-switch row names its evidence and its date rule.
14. `bun test ./.claude/hooks/` passes, and `pnpm lint` and `pnpm typecheck` pass.

## Lane

3: the hooks (`.claude/hooks/`), a skill (`release`) and a CI workflow file (`preview.yml`, its header comment only). Owner's word: 2026-12-03 01:08 UTC. Needs its plan audit, its one review and green CI.

## Reaches

From Graphify (Framework, index 39f0d69, which is `main` now; `main` since the audit's 066c22a changed no hook, skill, workflow or script file):

- `bodyChecks`: called by `createChecks` (create), `bashChecks` (`gh pr edit`) and `mcpChecks` (`update_pull_request`). It is not changed. The edit check sits beside it at the two edit call sites only, so create is untouched.
- `readPr`: its only caller on `main` is `gateChecks`. The edit check becomes its second caller, in `bashChecks` and `mcpChecks`, so every `gh pr edit` with a body and every `update_pull_request` with a body now reads the pull request from GitHub once (when a marker is set).
- `gateChecks`: called by `bashChecks` (`gh pr ready`, `gh pr merge`), `apiChecks` (REST merge, auto-merge, ready routes) and `mcpChecks` (ready, merge, auto-merge). `planAudit` and the ready-and-merge half of `previewLink` run there.
- `scripts/preview.ts`: not changed. `bodyMarker` gains a reader, `.claude/hooks/rules.test.ts` (the marker test). `bodyWithLink` is called by `putLinkInBody` and by `tests/scripts/preview.test.ts`; neither changes.
- `.github/workflows/preview.yml`: header comment only. The `preview` job and the pull requests it serves behave as before.
- `.claude/skills/release/SKILL.md`, line 31, read by every session; guarded by `.claude/hooks/rules-length.test.ts` (200 rows).
- `docs/superpowers/queue.md`: four new rows. `main` changed this file since the branch started (#129), so the merge of `main` may need a hand merge there.
- Tests: `.claude/hooks/rules.test.ts`, `.claude/hooks/rules-length.test.ts`. No journey and no screen: nothing in the product changes.
- People: every session in this repo that edits a pull request body, or marks one ready or merges it (observe only until the switch); after the switch, a failed preview stops merges in this repo until it is fixed.
- Not reached: Examples, Site and Editors hooks (step 8 queues Examples and Site).

Requested by **McThayDT**
