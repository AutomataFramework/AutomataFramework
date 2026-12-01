- Current task: lane 3 review of the GitHub allow rules build: Framework #38, Examples #33, Site #142, Editors #15.
- Last commit: 9cdced0 (Framework, examined); fe115c9 (Examples), 1d37862 (Site), e419672 (Editors). 2026-12-01 18:36 UTC from `date -u`.
- Next step: the builder thread "Add GitHub allow rules to repos" fixes the Important findings; this reviewer rechecks the fix diff only.
- Open decisions: none for the owner from this review. Finding 1's fix is a hook change, which needs the owner's yes under CLAUDE.md.

# Implementation audit 1: GitHub allow rules

**9cdced0 FAIL: 3 important** (the same verdict for fe115c9, 1d37862 and e419672: the two files are byte-identical)

Reviewer: Fable 5.2, medium. Read from `main` 4189ba5: `REVIEW.md`, the spec
(`docs/superpowers/specs/2026-12-01-gh-allow-rules-design.md`) and plan audit 1 with its recheck. `docs/superpowers/features.md`
has no journey this change touches (no product code).

## What holds

- AC1, AC2: `.claude/settings.json` holds exactly the spec's `allow` and `ask` lists in order; `permissions.test.ts` pins them,
  refuses broader `gh api` entries and any `deny`. Run at 9cdced0: `bun test ./.claude/hooks/` 60 pass, 0 fail. Against `main`'s
  settings the new test fails 2 of 3, so it fails by itself.
- AC3: `git diff origin/main...9cdced0 -- .claude/settings.json` adds only the `permissions` key (21 lines, 0 removed).
  `node .claude/hooks/rules.mjs --check` exits 0.
- AC4: sha256 measured on all four heads: `settings.json` 630e4683f443aeb5620ae885254ef9d9f023a49e008b4346a90b4aed08fa5fd2,
  `permissions.test.ts` 89bc1e1f94c7df2e19e4a6df691f759cc94356366537a944ecdd0f084d651e26. Each pull request changes those two
  files only, one commit, authored by McThayDT with a `Checked:` line; each body ends "Requested by **McThayDT**".
- AC5 and AC6 come after merge, as the spec says. Not run.
- Reaches: no exported symbol changes. Graphify (Framework, built at 1899fb5) does not index `permissions.test.ts` and links
  `rules.mjs` to `rules.test.ts` by name only, so there are no callers to list; the body's Reaches is complete.
- Same-repo merges stay gated: fed to the hook at 9cdced0, `gh api repos/AutomataFramework/AutomataFramework/pulls/38/merge -X
  PUT -f merge_method=merge` and the `ccr/auto_merge` route exit 2 (no PASS on 9cdced0), squash exits 2, and `gh pr merge 142 -R
  AutomataFramework/AutomataFrameworkSite --merge` exits 2. `--admin`, `gh repo edit --default-branch` and `--visibility`,
  rulesets, protection and the three delete casings all match an ask entry.
- GitHub's own gate (read 18:35 UTC): all four repos have an active `main` ruleset on `~DEFAULT_BRANCH` with no bypass actors:
  pull request required, merge commits only, required check `gate`, merge queue. Squash and rebase are off in repo settings. So
  GitHub still stops a squash and a merge without green CI. It does not know the PASS line: that lives only in the hooks.

## Method

Each command was fed to the real hook as a PreToolUse event from the Framework folder at 9cdced0
(`CLAUDE_PROJECT_DIR=$PWD node .claude/hooks/rules.mjs`). Exit 0 means the hook lets it through. Each exit-0 command below
starts `gh api repos/AutomataFramework/`, so it matches an allow entry, and contains none of the ask words, so it would run
with no prompt.

| Command (all start `gh api repos/AutomataFramework/`) | Hook exit |
|---|---|
| `AutomataFrameworkSite/pulls/142/merge -X PUT -f merge_method=merge` | 0 |
| `AutomataFrameworkSite/pulls/142/merge -X PUT -f merge_method=squash` | 0 |
| `AutomataFrameworkSite/pulls/142/ccr/auto_merge -X PUT -f merge_method=merge` | 0 |
| `AutomataFramework -X PATCH --input b.json` (file holds `{"default_branch":"dev"}`) | 0 |
| `AutomataFramework -X PATCH -f private=false` | 0 |
| `AutomataFramework -X PATCH -f visibility=private` | 0 |
| `AutomataFramework/transfer -f new_owner=someone` | 0 |
| `AutomataFramework/releases -f tag_name=v9.9.9` | 0 |
| `AutomataFramework/git/refs/heads/x -X DeLeTe` | 0 |
| `AutomataFrameworkSite/git/refs/heads/x -X PATCH -f sha=abc -F force=true` | 0 |

Nothing above was run against GitHub. The token in this cloud session has `admin: true` on all four repos.

## Findings

**1. Important. UNIT: the two `gh api` allow entries, with `rules.mjs` `apiChecks`.** REQUIREMENT: the spec's Outcome ("a merge
without its review … is still refused") and the brief ("nothing lets a merge skip review"). REASON: a session whose folder is
one repo can merge another repo's pull request through `gh api` with no review check and now no prompt. EVIDENCE: rows 1 to 3
exit 0, while the same routes on the session's own repo exit 2. `rules.mjs` returns early when the route names another repo
("another repository's hooks judge its own pull requests", the line before `ccr/auto_merge` is handled), which is true only for
a session started in the parent folder, where the launcher runs every repo's hooks. After a `cd` into one repo the launcher runs
only that repo's hooks (`launch.mjs`, "the repo the cwd is in"), and a Mac session started in a repo runs only its own. `gh pr
merge -R` is gated across repos; the `gh api` routes are not. GitHub's ruleset still wants green CI and a merge commit, but not
the PASS line. EXPECTED: a gated merge or mark-ready route for another repo of this org meets the same checks as `gh pr merge
-R`, or is refused. FIX: in `apiChecks`, replace the early return for another repo's slug with the same `merge_method` check and
`gateChecks(…, slug)` that `gh pr merge -R` gets, with a test in `rules.test.ts`; four repos, and upstream to the kit. It is a
hook change, so it needs the owner's yes. If the allow rules must merge first, add `"Bash(gh api *pulls/*/merge*)"` and
`"Bash(gh api *auto_merge*)"` to `ask` until the hook fix lands (cost: API merges prompt). Files: `rules.mjs`, `rules.test.ts`;
or `settings.json`, `permissions.test.ts` and the spec block.

**2. Important. UNIT: the `ask` list.** REQUIREMENT: the spec's "Ask, not allow, for what is hard to undo or moves the gate",
which names a default-branch change and a visibility change. REASON: the ask entries are words in the command text, and three
routes carry no such word. EVIDENCE: row 4 moves the default branch (and with it the `~DEFAULT_BRANCH` ruleset) from a body
file; rows 5 and 6 change visibility through `gh api` (only `gh repo edit --visibility` asks), which matters most for Editors
once it is private again; row 7 hands a repo to another owner. EXPECTED: each asks. FIX: add to `ask`
`"Bash(gh api *--input*)"`, `"Bash(gh api *visibility*)"`, `"Bash(gh api *private*)"` and `"Bash(gh api */transfer*)"`, and to
the test's by-name list. If asking on every `--input` call costs writers too much, the other route is the hook refusing a
repo-level PATCH whose body it reads `default_branch`, `private` or `visibility` in. Files: `settings.json`,
`permissions.test.ts`, the spec block.

**3. Important. UNIT: the `gh api` allow entries.** REQUIREMENT: CLAUDE.md, "Permission to act outside the repo (a release or
tag …) is asked by name", and lane 3 ("release approvals and tags"). REASON: creating a release, and the tag with it, runs with
no prompt. EVIDENCE: row 8 exits 0 and matches no ask entry. `publish.yml` runs only after `ci` on `main`, so a release does not
publish to npm by itself; the miss is the tag and the public release. EXPECTED: a release or tag asks. FIX: add
`"Bash(gh api *releases*)"` and `"Bash(gh api *tags*)"` to `ask` and to the test. Same files as 2.

**4. Nit. UNIT: the three delete entries.** The spec says "a delete in every spelling", but `gh` upper-cases the method (measured:
`gh api -X gEt repos/automataframework/automataframework` returns the repo), so `-X DeLeTe` deletes and matches none of
`DELETE`, `delete`, `Delete` (row 9). No session writes that by accident and patterns cannot ignore case; the hook already
upper-cases the method, so the real fix is there (a DELETE the hook sees with odd casing is refused). Queue with finding 1.

**5. Nit. UNIT: the `ask` list.** A forced branch move through `git/refs` (row 10) is a force-push by another route; `main` is
safe (ruleset `non_fast_forward`), other branches are not. `"Bash(gh api *force*)"` in `ask` closes it. Also unverified: a path
with `..` after the org (`repos/AutomataFramework/x/../../user/repos`) matches the allow entry; the cloud proxy refused my
read-only try, so I could not see what GitHub does with it. `"Bash(gh api *..*)"` in `ask` costs nothing.

**6. Pre-existing. UNIT: `rules.mjs`, `bypassFlags` observe.** In the session's own repo, `gh api …/merges -f base=main -f head=x`
and writes to `git/refs` are only observed (exit 0), not refused. The `main` ruleset refuses the merge on GitHub. Queue it with
the hook work; plan audit finding 10 (any session can post its own PASS line) is still open too.

## What the fix round must show

The cross-repo merge routes gated or asking (1), the four ask entries or the hook check for hidden fields (2), the release and
tag entries (3), the test and the spec block updated to match, and the four copies still byte-identical. The recheck reads only
that diff.
