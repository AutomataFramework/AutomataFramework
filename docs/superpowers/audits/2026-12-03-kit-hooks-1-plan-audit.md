- Current task: plan audit of #130 (KIT-a planAudit and KIT-p previewLink hooks), plan in the pull request body at 24b6b9b.
- Last commit: 066c22a (main, read 2026-12-03 01:12 UTC)
- Next step: the builder fixes I1 to I4 in the plan; this auditor rechecks only what changed.
- Open decisions: none.

# Plan audit: KIT-a and KIT-p hooks (#130), cycle 1

24b6b9b FAIL: 4 important

Auditor: Opus 5.5, medium (plan audit, CLAUDE.md Settings). Lane 3 (`.claude/hooks/`, the `release` skill). Owner's
yes: 2026-12-03 01:08 UTC (`owner-rules.md` line on the branch).

Read: the `## Plan`, `## Acceptance criteria`, `## Lane` and `## Reaches` of #130 at head 24b6b9b; on `main` 066c22a:
`.claude/hooks/rules.mjs`, `rules.json`, `rules-length.test.ts`, the `release` and `review` skills,
`.github/workflows/preview.yml`, `scripts/preview.ts`; the Examples and Site `scripts/preview.ts` and hooks.
Graphify (Framework, index 44dce83): `gateChecks` callers are `apiChecks` L598, `bashChecks` L502, `mcpChecks` L612;
`bodyChecks` callers are `bashChecks` L501, `createChecks` L343, `mcpChecks` L611. Both match `## Reaches`. Graphify
links no direct test to `rules.mjs` (only `rules.test.ts` by name), so the tests named in the plan are the right ones.

What holds: the marker and the "a line that ends with it" rule match `bodyWithLink` (`scripts/preview.ts` L30-L43),
so criterion 4 matches what the job writes. The preview job runs on every same-repo pull request with no path
filter (`preview.yml` `on:`), so hook-only pull requests do get the line. Leaving create out is right (the job adds the
line after `opened`). Sharing one `newestVerdict` helper with `prFlow`, and `covers` for notes-only commits and clean
merges, is the right reuse. Observe first follows `release` ("The hooks").

## Important

**I1. The `release` skill has no room for step 5.**
UNIT: plan step 5, `.claude/skills/release/SKILL.md`. TAG: Important. REQUIREMENT: criterion 8 (rules length passes);
CLAUDE.md Settings, release 200 rows.
REASON: `release` already sits at its limit, so one more sentence fails `rules-length.test.ts`.
EVIDENCE: the test's `rows()` on `main` 066c22a gives exactly 200 for `.claude/skills/release/SKILL.md` (limit 200).
"The hooks" paragraph (L31) is one long line; naming two more checks adds at least one row.
EXPECTED: the plan says how step 5 stays within 200 rows.
FIX: in the plan, step 5 names the words it shortens in the same paragraph (or elsewhere in `release`) so the row count
stays at most 200. Only the PR body changes now; later only `release/SKILL.md`.

**I2. The edit check refuses every body edit until the preview job has run, and forever when it fails.**
UNIT: plan step 1 and criterion 1 (`gh pr edit`, `update_pull_request`). TAG: Important. REQUIREMENT: the `release`
rule that a new check has no false blocks before `enforce`; CLAUDE.md "No stalls".
REASON: a body edit must carry a line only the preview job can write, after a build and upload (job timeout 10 minutes).
EVIDENCE: the line comes from `preview.ts body` after `upload` (`preview.yml`, last step); the plan checks the new body
on every edit. So an edit right after create (which `release` asks for: "check the body's last line after every
create or edit"), an edit while the job runs, and every edit on a pull request whose upload failed are refused, and the
session cannot write the link itself before the job has made it.
EXPECTED: on an edit the check only stops a body from dropping the line: it refuses when the body on GitHub now has a
line ending with the marker and the new body does not. Ready and merge still need the line.
FIX: rewrite step 1 and criterion 1 that way, with the GitHub body read the way `readPr` reads it (`gh pr view`, else
REST) and a refusal when neither can read it, as `gateChecks` does. Add a criterion: an edit of a pull request whose
GitHub body has no line yet is not refused. Files later: `rules.mjs`, `rules.test.ts`.

**I3. A failed preview now blocks the merge, against what `preview.yml` says, and the plan does not say so.**
UNIT: plan steps 1 and 5. TAG: Important. REQUIREMENT: CLAUDE.md "Report honestly" and lane 3 (a hard-to-undo
change is named in its plan).
REASON: with `previewLink` on merge, a Cloudflare outage or a broken upload stops every merge in the repo.
EVIDENCE: `preview.yml` header: "It is not part of `gate`: a preview that fails to upload never blocks a merge." A fork
pull request also gets no preview (`if:` on the job), so it could never merge.
EXPECTED: the plan names the new contract (owner rule: a playable link on every pull request) and what a session does
when the preview fails: fix the preview, never write the line by hand, report it.
FIX: one plan line naming it, plus updating that header sentence of `preview.yml` in this pull request (CI file, still
lane 3, already covered by the owner's yes for KIT-p) and the `release` sentence from I1. No other files.

**I4. Examples and Site are left out with no follow-up.**
UNIT: plan scope, queue row KIT-p. TAG: Important. REQUIREMENT: the brief, queue row KIT-p: "the body check refuses a
Framework, Examples or Site pull request without the `automata-preview-link` line".
REASON: the plan changes only Framework's `rules.mjs`; each repo runs its own hooks (`handOff`), so Examples and Site
pull requests stay unchecked.
EVIDENCE: `automataframeworkexamples/scripts/preview.ts` and `automataframeworksite/scripts/preview.ts` write the same
marker; neither repo's `.claude/` names `previewLink` or `planAudit`.
EXPECTED: the plan says this pull request covers Framework only and adds queue rows for the same checks in Examples and
Site (lane 3 each, under the same owner's yes), or covers them.
FIX: a "Scope" line in the plan and two queue rows in `docs/superpowers/queue.md` on this branch.

## Nits

- **N1. Marker copied by hand.** `rules.json` `previewLink.marker` repeats `bodyMarker` from `scripts/preview.ts`. If
  one changes, `enforce` blocks every merge. A test in `rules.test.ts` that the two are equal would catch it.
- **N2. A pasted link stops the job from adding the line.** `bodyWithLink` returns null when the body already holds
  the link without the marker (L48), so that pull request never gets the line and `previewLink` refuses it. The
  refusal text should say to remove the pasted link and push again.
- **N3. The switch row's evidence.** The observe log (`.git/rules-observe.jsonl`) is emptied at every PostToolUse and
  lives in one container, so "the observe log shows no false blocks" on 2026-12-04 has nothing to read. The queue row
  should name the evidence, for example running both checks against every pull request opened or merged since the
  merge.

## Pre-existing

- **P1.** A REST body edit (`gh api repos/.../pulls/<n> -X PATCH -f body=...`) meets only `bypassFlags`, which is in
  `observe` (`rules.json`), so `prBody` and the new edit check never see it. Queue it beside the GraphQL gating row.

## Not checked

- The model the plan was written on (owner rule: plans on Fable 5.2). The builder thread should state it.
