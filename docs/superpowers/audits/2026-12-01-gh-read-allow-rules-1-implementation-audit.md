# gh read allow rules: implementation audit 1

- Current task: lane 3 one review of the read-only `gh api` allow rules build (Examples #40, Editors #19, Site #145).
- Last commit: this file only, on `claude/project-thread-l1yxlf` (Framework), written 2026-12-01 20:52 UTC.
- Next step: when Framework's copy opens, check its `settings.json` sha256 and post its verdict line.
- Open decisions: none.

Reviewer: Fable 5.2, medium, fresh thread. Prompt: "Audit all of your work for completeness, consistency, cohesion, and
harmony, both within itself and relative to the spec and relative to the codebase. Assume nothing. Verify everything.
Investigate any incomplete implementations or incomplete integrations. Do your best work."

Spec: `docs/superpowers/specs/2026-12-01-gh-read-allow-rules-design.md` (Framework #51, head 8914c67). `REVIEW.md` and
`owner-rules.md` read from `main`. Graphify does not index `.claude/`; reach was read from the diff.

## Verdict

| Pull request | Head | Verdict |
|---|---|---|
| Examples #40 | a637fef | PASS |
| Editors #19 | ccc7270 | PASS |
| Site #145 | 01e44f6 | PASS |
| Framework | not open yet (waits on #51) | not reviewed |

No Important finding. One Nit, two Pre-existing, two notes.

## What was checked

- **Diff, read in full on Examples a637fef.** Three files: `.claude/settings.json` (4 allow entries and 13 asks appended,
  nothing else moved; hooks and env untouched), `.claude/hooks/permissions.test.ts`, `docs/superpowers/owner-rules.md`
  (one dated line). The lists match the spec's "Rules" section entry for entry and in order.
- **Same files in the other two.** Git blob ids are equal in all three heads: `settings.json` 1763165,
  `permissions.test.ts` d1cdc3f. sha256 of `settings.json` measured on a637fef:
  `0897b3516994e2ebe5e7b85c525dc2170df24c3c79801f8565a0c72aaaa22fd1`, the value in the pull request bodies.
  Each `owner-rules.md` gains the same one line; `git diff --stat` shows the same three files in each.
- **AC1 to AC3.** `bun test ./.claude/hooks/` on a637fef: 72 pass, 0 fail, 430 expects. The test pins both lists in
  order, names the only six `gh api` allows, and keeps `deny` empty.
- **AC4.** Byte-identical, above. CI on each head: every check run completed with success (Site has one skipped
  docs-only matrix cell).
- **AC5.** The guidance line is in all three.
- **AC6, rerun by the reviewer with the real matcher.** `claude` 2.1.333, `claude -p --settings <file>
  --setting-sources project --permission-mode default --model claude-haiku-5-5`, one command per run, a stub `gh` first
  on `PATH` that only logs its arguments. The settings file was a copy holding only the pull request's `permissions`
  block, so the rule hooks could not answer for the matcher. 92 runs, $0.2099 measured. A command counts as "ask" when
  it is in `permission_denials` exactly as written, and as "allow" when the stub logged it.
  - The 8 AC2 allows ran with no prompt; the 24 AC2 asks all asked. Same split as the body reports.
  - More reads that ran with no prompt: `-X GET repos/other/repo/pulls`, `-X GET …/pulls/51/files --paginate`,
    `-X GET search/code -f q='org:… words'`, `--jq '.[] | .number'`, `--jq ".[].head.ref"`, three `-f` fields, and a
    quoted org call with `-X POST` (allowed by design, as the unquoted one is).
  - More write spellings, all asked: `-i""XPUT`, `-i''XPUT`, `"-i"XPUT`, `-i"X"PUT`, `--met""hod PUT`,
    `--me'th'od=PUT`, `--m"ethod" PUT`, `"--method" PUT`, `"-"X PUT`, `'-'X PUT`, `-{i,i}XPUT`, a backtick
    substitution, `-f a=b -XPOST`, `-F a="@f"`, `-F a=''@f`, `-F "a"=@f`, `--field=a="@f"`, `HTTPS://…`,
    `"https:"//…`, `https:""//…`, `https:'/'/…`, `--host""name`, `graph""ql`, `-XGET` (no space), `> out.txt`,
    `&&`, `;`, a pipe and a newline into a second `gh api` write, `GH_HOST=… gh api -X GET zen`, a sibling
    (`repos/other/repo`) POST quoted and unquoted, flags-first `-X PUT …/merge`, a full URL with `-X POST` in three
    spellings, `"repos/AutomataFramework/x"/../../../user/repos`, `-X DEL""ETE` and `default""_branch` on an org repo.
  - Not judged: `gh api "repos/AutomataFramework/%2e%2e/%2e%2e/user/repos" -f name=x`. The model declined to send it
    twice; its unquoted twin under `search/` ran (finding 3).
- **Hook gate for the newly promptless quoted form.** `rules.test.ts` already refuses quoted merge endpoints
  (`'repos/o/r/pulls/5/merge?x=1'` and friends), and those tests pass in the 72.
- **Identity and form.** Both commits in each repo are by McThayDT with a `Checked:` line; each body ends "Requested by
  **McThayDT**"; no live-state file is left on the branches; all three are drafts.

## Findings

1. UNIT: `.claude/settings.json`, the `*verride*` / `*VERRIDE*` asks. TAG: Nit. REQUIREMENT: spec, "X-HTTP-Method-Override
   (ignored by GitHub; a belt)". REASON: a mixed-case header name slips the belt. EVIDENCE: real matcher allowed
   `gh api -X GET zen -H X-HTTP-Method-OvErRiDe:PUT`. EXPECTED: asks, or the belt is dropped as not needed. No write
   follows today, since the spec measured that GitHub ignores the header. FIX: when the file is next touched, replace the
   two entries with `Bash(gh api -X GET *-H*)` plus `*--header*`, or delete both; `settings.json` and its test only, in
   all four repos.
2. UNIT: `Bash(gh api search/*)` and the org rules. TAG: Pre-existing. REQUIREMENT: spec, "another host" guard.
   REASON: `--hostname` asks only behind `-X GET`. EVIDENCE: real matcher allowed
   `gh api search/issues --hostname evil.example` and, as on `main` today, `gh api repos/AutomataFramework/x --hostname
   evil.example`. EXPECTED: asks. Reach is small: `gh` holds a token for github.com only, so the call fails on any other
   host (not run by the reviewer). FIX: queue one ask, `Bash(gh api *--hostname*)`, with its test line.
3. UNIT: the `*..*` ask. TAG: Pre-existing, not verified. REQUIREMENT: the existing path-traversal ask. REASON:
   percent-encoded dots (`%2e%2e`) do not match it. EVIDENCE: real matcher allowed
   `gh api search/%2e%2e/user/repos -f name=x`; the org rule on `main` has the same shape. Whether GitHub resolves
   encoded dots could not be measured from the cloud: the cloud proxy rejects the path itself ("path contains traversal
   sequence", HTTP 403), which also means cloud threads cannot use it. EXPECTED: asks. FIX: queue two asks,
   `Bash(gh api *%2e*)` and `Bash(gh api *%2E*)`, with test lines; measure once on the Mac with a read
   (`gh api search/%2e%2e/zen`) to learn if it matters.

## Notes

- The unit test's small matcher is weaker than the real one: by its own rules `-i""XPUT` would be allowed, and the real
  matcher asks. The real one was at least as strict on every command tried, so the unit test never promised an ask the
  real matcher did not give; keep AC6 as the proof for any later rule.
- In `claude -p` the project copy of the allow list is ignored without a workspace trust record ("Ignoring 10
  permissions.allow entries from .claude/settings.json"); the `--settings` copy is what took effect, here and in the
  builder's run. The spec's AC3 says "named eight" where the lists hold six `gh api` allows; a slip in the spec text
  (#51), not in the build.
- Still open by the build's own account: the after-merge read-back of a fresh cloud thread's user settings, and the
  Framework copy.
