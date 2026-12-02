# gh write-only ask rules: plan audit and implementation audit 1

- Current task: lane 3 plan audit and one review of the write-only `gh api` ask rules (Framework #64, Examples #45,
  Editors #21, Site #149).
- Last commit: this file only, on `claude/project-thread-w689nx` (Framework), written 2026-12-02 00:34 UTC.
- Next step: the builder fixes finding 1 in all four repos and messages this reviewer, which reads only the fix diff.
- Open decisions: none.

Reviewer: Fable 5.2, medium, fresh thread. Prompt: "Audit all of your work for completeness, consistency, cohesion, and
harmony, both within itself and relative to the spec and relative to the codebase. Assume nothing. Verify everything.
Investigate any incomplete implementations or incomplete integrations. Do your best work."

The plan is the pull request body (short path plan, lane 3); it is audited here with the build, in one file.
`REVIEW.md` read from `main` (99e5727). Graphify does not index `.claude/`; reach was read from the diff.

## Verdict

| Pull request | Head | Verdict |
|---|---|---|
| Framework #64 | 62e8fa0 | FAIL: 1 important |
| Examples #45 | ee4b296 | FAIL: 1 important |
| Editors #21 | 7898f53 | FAIL: 1 important |
| Site #149 | fa92a44 | FAIL: 1 important |

One Important finding (the same one in all four, since the files are the same), two Nits, three Pre-existing. The
fix is one added ask rule and its test lines.

## Plan audit

The plan is sound in shape: keep the allow list, and ask only when a write marker is present, pairing each guarded
endpoint with each marker in both orders. Its marker table is incomplete: it lists the grouped forms ` -iX`, ` -if`,
` -iF` but `gh` reads any run of the `-i` switch before a value flag (`-iiX`, `-iiif`), which the table does not
name (finding 1). Its claim that "PR text never trips" the markers holds for bare words only (finding 2). Everything
else in the plan matches the build.

## What was checked

- **Diff, read in full on Framework 62e8fa0.** Two files: `.claude/settings.json` (ask list only; allow, hooks and env
  untouched) and `.claude/hooks/permissions.test.ts`. The ask list in the file equals the list the test pins, and
  equals `/mnt/project-files/gh-ask-rules/perms.json` entry for entry.
- **Same files in the other three.** Git blob ids are equal at all four heads: `settings.json` de3d28f,
  `permissions.test.ts` f9e011b. Each diff against `main` shows the same two files, 199 added and 37 removed.
- **Unit test.** `bun test ./.claude/hooks/permissions.test.ts` on 62e8fa0: 7 pass, 0 fail, 103 expects.
- **Real matcher, rerun by the reviewer.** `claude` 2.1.334, `claude -p --settings <file> --setting-sources project
  --permission-mode default --model claude-haiku-5-5`, one command per run, a stub `gh` first on `PATH` that only
  logs its arguments, and a settings file holding only the pull request's `permissions` block. 76 runs. "Asked" means
  the exact command is in `permission_denials`; "ran" means the stub logged it.
  - Ran with no prompt, as the criteria want: `…/AutomataFrameworkSite/rulesets`, the same with `-i`, a comment whose
    text holds `FAIL` and `-i`.
  - Asked, as wanted: `-X"DELETE"`, `-X'DELETE'`, `"-X" DELETE`, `-X \DELETE`, `-X""DELETE`, `--meth""od DELETE`,
    `-X ""DELETE`, `-X $M`, `-ii -X DELETE`, `-X DELETE --hostname github.com`; on a ruleset `-X"PUT" -f`,
    `"-X" PUT`, `-X \PUT`, `rule""sets`, `rule\sets`, `"-f"`, `--raw-field`, `--field`; `-F "force"=true`;
    `refs/"tags"/v1`; `/.%2E/.%2e/`, `/"."./`, `/.\./`. The real matcher reads through quotes and backslashes, so
    those spellings do not hide a marker.
  - Ran with no prompt and should not have: finding 1.
  - Not judged (the model would not send them): a tab after `-X`, `-\X`, `$'DELETE'`, `{DELETE,}`,
    `-f "visibility"=`, `visi""bility=`, `'private'=`, a collaborators PUT.
- **Does `gh` really read the doubled switch?** Yes: `gh api repos/AutomataFramework/AutomataFramework/rulesets
  -iiXHEAD` returned `200` with headers and no body, so the method after `-ii` was used (a harmless HEAD).
- **The hooks do not cover this.** `rules.mjs` gates merges and pull request flow; it has no rule for a `gh api`
  delete or a ruleset write, so the ask list is the only prompt for them.
- **Identity and form.** Commits at all four heads are by McThayDT with a `Checked:` line; no live-state file is on
  the branches; Framework #64's body ends "Requested by **McThayDT**".
- Not checked: CI on the four heads, and the other three bodies' last line. Both are read at the recheck.

## Findings

1. UNIT: `.claude/settings.json` ask list, and `WRITE` in `permissions.test.ts`. TAG: Important. REQUIREMENT:
   acceptance criterion 4 ("Deletes, ruleset/protection writes, releases/tags writes ... still ask"). REASON: a
   doubled `-i` in front of the method or field flag hides the write from every ask rule, and the old word rules
   (`*DELETE*`, `*rulesets*`, `*releases*`, `*tags*`) did ask on these, so this is a step back. EVIDENCE: the real
   matcher ran each of these with no prompt:
   `gh api repos/AutomataFramework/AutomataFramework/git/refs/heads/claude/x -iiXDELETE`, the same with `-iiiXDELETE`,
   `gh api repos/AutomataFramework/AutomataFrameworkSite/rulesets/1 -iiXPUT`,
   `gh api repos/AutomataFramework/AutomataFrameworkSite/rulesets -iif name=x`,
   `gh api repos/AutomataFramework/AutomataFramework/releases -iiF tag_name=v1`,
   `gh api repos/AutomataFramework/AutomataFramework/git/refs/tags/v1 -iiXPATCH -iif sha=abc`. EXPECTED: each asks.
   FIX: add one ask, `Bash(gh api * -ii*)`, after `Bash(gh api * -iX*)`, and add the six commands above to the
   "still ask" test (they fail on the current list). Checked by the reviewer in the harness with that one rule added:
   the `-iiXDELETE`, `-iiiXDELETE`, `-iif` and `-iiF` commands all asked, and `…/rulesets -i` and
   `…/pulls/61 -i --jq .title` still ran. Files: `settings.json` and `permissions.test.ts` only, in all four repos.
2. UNIT: the guarded-endpoint pairs with `-f`. TAG: Nit. REQUIREMENT: acceptance criterion 3 and the body's line
   "PR text and base64 file content never trip them". REASON: text or a file path that holds `/releases`, `/tags`,
   `/rulesets`, `/protection` or `/transfer` still asks, because `-f` is always there. EVIDENCE: real matcher asked
   on a pull request create with `-f body="Notes live in docs/releases and refs/tags."` and on
   `…/contents/docs/releases/notes.md -X PUT -f …`. The same holds for text that holds `-X D`, `--method`, `/..` or
   `private=`. It errs on the safe side (an extra prompt, far rarer than before). EXPECTED: the body says so.
   FIX: reword the body's line; no rule change.
3. UNIT: `matches` in `permissions.test.ts`. TAG: Nit. REASON: the test's small matcher does not read through quotes
   or backslashes as the real one does, so by the test's own rules `-X"DELETE"` is allowed while the real matcher
   asks. The test never promises an ask the real matcher does not give; keep the real-matcher run as the proof for
   every later rule. FIX: none needed now.
4. UNIT: the guarded path names. TAG: Pre-existing. REASON: GitHub decodes percent-encoded letters in a path, so a
   guarded name can be spelled past the rules; the old `*rulesets*` rule had the same gap. EVIDENCE: the read
   `gh api repos/AutomataFramework/AutomataFramework/rule%73ets` returned 200 with the rulesets list, and the real
   matcher ran `…/rule%73ets/1 -X PUT` with no prompt. (`…/Rulesets` returned 404, so letter case is not a gap.)
   EXPECTED: asks. FIX: queue one ask on a `%` in the endpoint paired with a write marker, with test lines.
5. UNIT: repo settings fields. TAG: Pre-existing. REASON: only `default_branch=`, `visibility=`, `private=` and
   `force=` ask; other repo settings never did. EVIDENCE: real matcher ran `… -X PATCH -F archived=true` and
   `… -X PATCH -f name=renamed` with no prompt, as the old rules would. EXPECTED: the owner's call whether archive
   and rename should ask. FIX: queue `archived=` and, if wanted, a rename guard.
6. UNIT: endpoints outside the guarded five. TAG: Pre-existing. REASON: a workflow dispatch and a webhook create
   never asked. EVIDENCE: real matcher ran `…/actions/workflows/publish.yml/dispatches -f ref=main` and
   `…/hooks -f name=web -F active=true` with no prompt; the old rules had no word for them either. Reach: the cloud
   token is refused on hooks today; a dispatch of the publish workflow is lane 3. EXPECTED: asks. FIX: queue
   `/dispatches` and `/hooks` as guarded endpoints.

## Notes

- A `X-HTTP-Method-Override` header runs with no prompt outside `-X GET`; GitHub ignores the header (measured in the
  read-rules spec), so nothing follows from it.
- The reviewer made three live `gh` reads (`-iiXHEAD`, `/Rulesets`, `/rule%73ets`) before the coordinator asked for
  harness-only probes; no live write was made, and nothing live was run after that.
