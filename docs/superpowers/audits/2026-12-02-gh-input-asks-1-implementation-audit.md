# gh body-file (--input) ask rules: plan audit and implementation audit 1

- Current task: lane 3 plan audit and one review of the narrowed `--input` ask (Framework #69, Examples #47,
  Editors #22, Site #150).
- Last commit: this file only, on `claude/project-thread-w689nx` (Framework), written 2026-12-02 01:14 UTC.
- Next step: the builder fixes finding 1 in all four repos and messages this reviewer, which reads only the fix diff.
- Open decisions: none.

Reviewer: Fable 5.2, medium, the thread that reviewed the write-only asks. Prompt: "Audit all of your work for
completeness, consistency, cohesion, and harmony, both within itself and relative to the spec and relative to the
codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or incomplete integrations.
Do your best work." The plan is the pull request body; it is audited here with the build. No live `gh` probe was
run: the real matcher was driven through the harness with a stub `gh` only.

## Verdict

| Pull request | Head | Verdict |
|---|---|---|
| Framework #69 | 946681d | FAIL: 1 important |
| Examples #47 | ca81416 | FAIL: 1 important |
| Editors #22 | 48587d2 | FAIL: 1 important |
| Site #150 | 34fc81a | FAIL: 1 important |

One Important finding, the same in all four. One Pre-existing. The fix is two added ask rules and two test lines.

## Plan audit

The plan is sound for what it names: a body file with any method flag asks, and a body file on one of the five
guarded paths asks. It misses that the old rule also hid field values, and one guarded write is named by a field
value, not by the path: a tag made through `git/refs` is guarded today only because `-f ref=refs/tags/…` shows
`/tags` in the command. Inside a body file that text is out of sight (finding 1). No other guarded write is reached
by a plain POST: repo settings (`default_branch`, `visibility`, `private`), a forced ref move and every delete
need `-X`, which asks with `--input`; GitHub has no method override in a body.

## What was checked

- **Diff, read in full on Framework 946681d.** `.claude/settings.json`: `*--input*` replaced by `*--input*-X*`
  and `*-X*--input*`, and ten pairs added (`--input` with each guarded path, both orders); allow, hooks and env
  untouched. `permissions.test.ts`: `--input` joins `WRITE`, two allow cases, six ask cases.
  `.claude/skills/this-repo/SKILL.md`: the new section, 12 lines, and it matches the rules.
- **Same in all four.** Blob ids equal at the four heads: `settings.json` 2c923cf, `permissions.test.ts` d3a18a9.
  The lines added to each repo's `this-repo` skill are the same text (equal sha256 of the added lines).
- **Unit tests.** `bun test ./.claude/hooks/` on 946681d: 77 pass, 0 fail, 549 expects.
- **Real matcher, harness only** (`claude` 2.1.334, stub `gh`, the head's `permissions` block, 23 runs).
  - Ran with no prompt, as wanted: pull request create with `--input b.json --jq …`, a comment with `--input`,
    a review with `--input=b.json`.
  - Asked, as wanted: a repo `--input` with `-X PATCH` in both orders, `-XPATCH`, `-iXPATCH`,
    `--method PATCH`, `-X DELETE`; `--input` and `--input=` on `/rulesets`, flags first, `"--input"`,
    `--inp""ut`; `--input` on `/protection/required_signatures`, `/releases`, `/git/tags`, `/transfer`.
  - Ran with no prompt and should not have: finding 1.
- **Identity and form.** Commits by McThayDT with a `Checked:` line; no live-state file on the branches;
  Framework #69's body ends "Requested by **McThayDT**". CI was not read; it is read at the recheck.

## Findings

1. UNIT: `.claude/settings.json` ask list and `permissions.test.ts`. TAG: Important. REQUIREMENT: the standing
   criterion that tag writes still ask (#64), and this body's "on a guarded endpoint it asks". REASON: a tag can be
   made by a plain POST to `git/refs` whose body names `refs/tags/…`; with a body file the command shows neither
   `/tags` nor `-X`, so nothing asks. The rule this change removes (`*--input*`) did ask. EVIDENCE: the real
   matcher ran `gh api repos/AutomataFramework/AutomataFramework/git/refs --input b.json` with no prompt, while
   the inline twin `… /git/refs -f ref=refs/tags/v1 -f sha=abc` asks. The hooks do not stop it: their
   `git/refs` rule is in observe mode. The cloud proxy refuses tag writes, so the reach today is the owner's Mac.
   EXPECTED: asks. FIX: add `Bash(gh api */git/refs*--input*)` and `Bash(gh api *--input*/git/refs*)`, and the
   command above in both orders to the "still ask" test. Checked by the reviewer in the harness with those two
   rules added: both orders asked, and the pull request create with `--input`, the inline branch create
   (`git/refs -f ref=refs/heads/claude/x -f sha=abc`) and a read of `git/refs/heads/main` still ran. Files:
   `settings.json` and `permissions.test.ts` only (one more line in the skill section is welcome), in all four.
2. UNIT: other plain POST routes. TAG: Pre-existing. REASON: `…/merges` and `…/branches/main/rename` run with no
   prompt with `--input`; they run the same way with `-f` today, and the old word rules did not ask either.
   EVIDENCE: real matcher ran both with `--input b.json`. EXPECTED: the owner's call for the branch rename.
   FIX: queue a `/rename` guard beside the archive and rename row.
