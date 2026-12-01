bef9781 PASS

- Task: recheck of plan audit 1's findings on the gh read allow rules spec (AutomataFramework PR #51).
- Last commit: audit file only.
- Next step: none for this auditor; the builder starts unit 1 (test first).
- Open decisions: none.

# Plan audit 2: gh read allow rules (fix recheck)

Commit examined: `bef9781`. Scope: only the change since `63da41a`
(`git diff 63da41a bef9781 -- docs/superpowers/specs/2026-12-01-gh-read-allow-rules-design.md`; the other file in
`ff448f7..bef9781` is the round 1 audit file). Auditor: Opus 5.5, medium.

## Checked with the real matcher

The thirteen ask guards as now written were loaded into Claude Code with
`claude -p --settings <file> --setting-sources project --permission-mode default` (Haiku 5.5) and a stub `gh` that only
logs its arguments, the same method as round 1.

Ran with no prompt: `gh api search/issues?q=repo:x`, `gh api -X GET search/issues -f q=repo:x`.
Asked: `gh api -X GET https://example.com/`, `gh api -X GET HTTPS://example.com/`, `-F a=@f`, `-F 'a'=@f`,
`-F a="@f"`, `-F a=@-`, `-H "X-HTTP-METHOD-OVERRIDE: PUT"`. The stub log holds only the two allowed calls.

## Findings

- I1 (full URL and `-F key=@file`): fixed. Guards `*://*` and `*=@*` are in the list, explained in the spec, and both
  cases are in AC2's asks. Measured above, including quoted and uppercase spellings.
- I2 (AC6 skipped the real matcher): fixed. AC6 now drives `claude -p ... --permission-mode default` with a stub `gh`
  over the AC2 list and compares `permission_denials` and the stub log with AC2; AC2 is labelled a model.
- N1: taken (`*VERRIDE*` added; the guard is described as a belt, with the measurement).
- N2: taken (AC2 and the guidance line use `-X GET search/issues -f q=...`; `search/issues?q=` also listed).

Nothing new found in the changed lines. Counts agree: "thirteen" in both places, and the list holds thirteen entries.
