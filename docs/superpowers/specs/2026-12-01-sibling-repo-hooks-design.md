# Rule hooks judge a command that names a sibling repo

Lane 3 (`.claude/`). Owner's word: the 16:53 UTC card (`owner-rules.md`): allow rules for merges and GitHub commands in
all four repos. Its review left two ask entries (`Bash(gh api *pulls/*/merge*)`, `Bash(gh api *auto_merge*)`) "until
the hook gate for that route lands" (Framework #38, recheck `9efb710 PASS`): this is that gate. Hook fixes also go
upstream (owner, memory: kit `mcthaydt/claude-md-kit` and the kit pages in `mcthaydt/McThayDT-Website`).
Queue items: "a command in one repo that names a sibling repo … is judged by no hook" and "`env VAR=x gh …` and
`env VAR=x git …` skip the command parser". Plan and build in one thread (Opus 5.5, medium), as the coordinator set
it; the plan audit and the review are fresh threads.

## Outcome

A command run from one repo's folder that acts on a sibling repo (`gh api repos/AutomataFramework/<other>/pulls/N/merge`,
`ccr/auto_merge`, `ccr/ready_for_review`, `gh pr merge -R <other>`, `GH_REPO=<other> gh …`, `git -C ../<other> push`,
`cd ../<other> && git push`, the GitHub tools with another `owner`/`repo`) is judged by **that repo's own hooks**: its
`rules.json` reviewers and notes paths, its git history, its CLAUDE.md. Today each of these is skipped ("another
repo's hooks judge it"), but no other repo's hooks run, since a session started in a repo runs only that repo's
`rules.mjs`, and the launcher runs only the repo the cwd is in. Green CI stays GitHub's job (the `main` ruleset's
required `gate` check and merge queue on all four repos); the hooks gate the review, as for a same-repo merge.

And `env VAR=x gh …`, `env -u X git …` and `X=1 env Y=2 git …` are parsed like `VAR=x gh …` (today the word after
`env` is `VAR=x`, so the command is never recognised).

Once both land in all four repos (and the allow-rules PRs have merged), the two ask entries can go, so a cloud thread
can merge a sibling's pull request with no prompt, through the gate.

Pattern: Chain of Responsibility. Each repo's hooks handle their own repo; a command for another repo is passed to the
handler that owns it (that repo's `rules.mjs`, run as a child process) instead of being dropped. Fail-safe default
kept from #32: a handler that cannot run, or a gated call whose owner cannot be found, is refused.

## Design

`bashChecks`, `apiChecks` and `mcpChecks` today `return`/`continue` at five places with "another repo's hooks judge
it". Each becomes `handoff(target)`, where target is `{ dir }` (a folder) or `{ slug, gated }`:

| Where | Today | Hand off to |
|---|---|---|
| `git` (`-C dir`, after `cd`) whose top folder is another repo | skipped | `{ dir }` |
| `gh` (not `api`) from another repo's folder, no `-R`/`GH_REPO` | skipped | `{ dir }` |
| `gh` (not `api`) with `-R` or `GH_REPO` naming another slug | judged here with this repo's rules (wrong reviewers, wrong git) | `{ slug, gated: ready/merge }` |
| `gh api` REST write to `repos/<o>/<r>/…` (placeholders filled from `GH_REPO`, else the folder) naming another slug | gated routes skipped; other writes judged here by cwd | `{ slug, gated: merge/auto_merge/ready route }` |
| GitHub tool with another `owner`/`repo` | skipped | `{ slug, gated: merge/auto-merge/ready }` |

Slugs compare case-insensitively (`AutomataFramework` and `automataframework` are the same). GraphQL is unchanged: it
names no repository, and its merges are already refused everywhere.

`judge()` then runs each target once (never this repo):
- **Find it.** `{ dir }`: its git top folder, if it has `.claude/hooks/rules.mjs`; none means no hooks to run (today's
  behaviour, kept: the existing test "a command in another repo is left to that repo's hooks" still passes).
  `{ slug }`: the folder next to this repo (a child of this repo's parent folder) with `.git` and
  `.claude/hooks/rules.mjs` whose `origin` slug matches.
- **Not found.** A gated call on a repo with this repo's owner is refused (`prFlow`): "No copy of `<slug>` with its
  hooks sits next to this repo, so its rules cannot check this merge. Clone it next to this one." Anything else (an
  ungated call, another owner's repo) goes through as today.
- **Run it.** `node <dir>/.claude/hooks/rules.mjs` with the same input on stdin, `CLAUDE_PROJECT_DIR=<dir>` and
  `KIT_RULES_HANDOFF=1`. A handed-off run judges its own repo and hands off nothing, so no run loops. All handoffs of
  one call share a 20 s limit (`KIT_RULES_TIMEOUT_MS`, the launcher's variable), under the 30 s the settings give the
  hook.
- **Its answer.** Exit 2: its refusal lines join this one's, named by its folder. Exit 0: nothing (its observe notes
  stay in its own observe file). Anything else (crash, signal, time out): refused (`hookError`), "the rule hooks of
  `<dir>` could not run", as the launcher does.

Launcher: when it runs every repo below the cwd (the session's cwd is the parent folder), each repo is already judged
by its own hooks, so it sets `KIT_RULES_HANDOFF=1` for them and a sibling merge is not judged four times. When it runs
the one repo the cwd is inside, it does not set it, so that repo hands off.

`env` prefix: the wrapper loop in `bashChecks` becomes one loop that strips, in any order and any number of times,
`NAME=value` words (kept in `env`), `env` with its options (`-i`, `-`, `--`, `-0`, `-v`; `-u NAME`/`--unset=NAME`;
`-C dir`/`--chdir=dir`, which moves the command's folder), and `command`, `sudo`, `time`, `exec`, `nohup`, `nice` (with
`-n N`). `env -S` / `--split-string` (a string `env` splits into words again) is refused (`prFlow`, unreadable)
when that string's first word is `gh` or `git`.

## Acceptance criteria

Each is a test in `.claude/hooks/rules.test.ts`, written first and seen failing on `main` (`8cfdc72`). The tests add a
sibling repo next to the test repo (`<root>/sib`, origin `<root>/o/s.git`, slug `o/s`) with the same hooks and a
different trusted reviewer (`sam`), so a test can tell whose rules judged.

- AC1. From the test repo's folder, `gh api repos/o/s/pulls/7/merge -X PUT -f merge_method=merge`, the
  `ccr/auto_merge` route and `ccr/ready_for_review` are refused with no PASS on the sibling's head, refused with only
  `ann`'s PASS (the test repo's reviewer, not the sibling's), and let through with `sam`'s PASS on the head. The same
  for `repos/O/S/…` and `/repos/o/s/…`. `-f merge_method=squash` on the sibling route is refused.
- AC2. `gh pr merge 7 --merge -R o/s`, `GH_REPO=o/s gh pr merge 7 --merge` and `gh pr ready 7 -R o/s` follow the same
  rule (sibling's reviewers). `gh pr merge 5 --merge -R o/r` (this repo's own slug) is still judged here.
- AC3. `git -C ../sib push origin main`, `cd ../sib && git push -f origin x` and `git -C ../sib commit -m "x"` (no
  Checked: line, sibling enforces it) are refused; `git -C ../sib push origin feature` is let through. The existing
  "another repo with no hooks" test passes unchanged.
- AC4. `mcp__github__merge_pull_request` with `owner: 'o', repo: 's'` follows AC1's rule.
- AC5. With no sibling folder for it: `gh api repos/o/missing/pulls/1/merge -X PUT -f merge_method=merge` (same owner,
  gated) is refused and the reason names `o/missing`; `gh api repos/o/missing/issues/1/comments -f body=x` and
  `gh api repos/x/y/pulls/1/merge -X PUT -f merge_method=merge` (another owner) go through as today.
- AC6. A sibling whose `rules.mjs` exits 1, and one that sleeps past `KIT_RULES_TIMEOUT_MS`, make a gated sibling call
  refused, naming the folder.
- AC7. With `KIT_RULES_HANDOFF=1`, the sibling route is not handed off (the hook exits 0 for AC1's no-PASS merge), so
  a handed-off run cannot loop.
- AC8. The launcher, run from the parent folder, passes `KIT_RULES_HANDOFF=1` to the repos it runs; run from inside
  one repo, it does not (AC1's no-PASS merge from the parent folder is refused once, by `sib`).
- AC9. `env` prefix: refused: `env X=1 git push -f origin feature`, `X=1 env Y=2 git push origin main`,
  `env -u FOO git push --force`, `env GH_REPO=o/s gh pr merge 7 --merge` with no PASS, `env -i gh pr merge 5 --squash`,
  `env -S 'gh pr merge 5 --squash'`, `env -C ../sib git push origin main`, `nice -n 5 git push -f origin feature`;
  let through: `env X=1 git push origin feature`. `env GIT_AUTHOR_NAME=Bob git commit -m "x\n\nChecked: lint"` is
  refused (identity).
- AC10. Every test that passes on `main` passes unchanged (`bun test ./.claude/hooks/`), `rules.mjs --check` exits 0,
  and `rules.mjs`, `launch.mjs`, `rules.test.ts` are byte-identical in all four repos (sha256 in each PR body).
- AC11. Verify, like a person, in this cloud container from `/home/user/automataframework`: the real hook, fed (not
  run) `gh api repos/AutomataFramework/AutomataFrameworkSite/pulls/<an open PR>/merge -X PUT -f merge_method=merge`,
  is refused naming the missing PASS; fed the same for a PR whose head carries the reviewer's PASS, it exits 0. Timed:
  under 20 s.

## Plan

| # | Unit | Waits on | Files | Output | Check |
|---|---|---|---|---|---|
| 1 | Tests first | plan audit PASS, spec merged | `rules.test.ts` (Framework) | failing tests | AC1-AC9 fail on `main` |
| 2 | Handoff and `env` | 1 | `rules.mjs`, `launch.mjs` (Framework) | the change | AC1-AC10 pass, AC11 run |
| 3 | Copy to Examples, Editors, Site | 2 | the same three files | byte-identical copies | AC10 in each, CI green |
| 4 | Review | 3 | none | one review over all four PRs | PASS |
| 5 | Merge | 4, CI green | none | merged, read back | `main` green |
| 6 | Drop the two ask entries | 5 and the allow-rules PRs merged | `.claude/settings.json`, `permissions.test.ts` (all four) | the entries gone | `permissions.test.ts` updated first; same reviewer rechecks |
| 7 | Cloud setup script | 6 | tell the coordinator: the user-level lists lose the same two entries (the allow-rules thread's unit 7) | message | read back by that thread |
| 8 | Upstream | 5 | `mcthaydt/claude-md-kit` hooks folder; the kit pages in `mcthaydt/McThayDT-Website` (attached with `add_repo`) | one PR in each, reported to the owner | their own CI |

One PR per repo, one reviewer over all four (as for #32). Framework has three open PRs today (#36, #38, #39), so this
spec's PR and unit 2's PR each open when a place frees; the plan audit reads the pushed commit. Unit 6 rides in unit
2's PRs if the allow-rules PRs have merged by then, else it is its own small lane 3 PR with the same reviewer.

## Reaches

Graphify (Framework, index `1899fb5`): `rules.mjs` has no importers but `rules.test.ts`; it runs as the hook command
in `.claude/settings.json` and from `launch.mjs` (user-level launcher). Changed: `bashChecks`, `apiChecks`,
`mcpChecks`, `judge`, `launch.mjs` `runRepoHooks`. Every Bash and GitHub-tool call of every session in all four repos
passes through it. No product code, journeys or screens.

## Not in scope

`-X DeLeTe` (allow-rules nit 4), observe-only `merges`/`git/refs` writes, the extra GraphQL mutations queue item, the
self-PASS queue item, `bash -c '…'` and other shells inside a command, and a CI check in the hooks (GitHub's ruleset
does that). Another owner's repo is left to its own setup.
