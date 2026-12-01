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
it". Each becomes `handoff(target)`, where target is `{ dir }` (a folder) or `{ slug, gated }`. Every comparison of two
slugs is exact equality, lowercased (`AutomataFramework` and `automataframework` are the same; `o/rs` is not `o/r`).
This replaces `mcpChecks`' substring test `origin.includes(owner/repo)` (`rules.mjs:438`), under which Site took a tool
call on Framework for its own (audit 1, finding 6).

**The repo a command acts on.**

| Command | Its repo | Then |
|---|---|---|
| `git` (`-C dir`, after `cd`, after `env -C`) | the folder's top folder | another repo with hooks: `{ dir }`; no hooks: as today (nothing to run) |
| `gh` (not `api`) | `-R`/`--repo`, else `GH_REPO`, else a pull request URL argument (`slugOf` reads it), else the folder's `origin` | this repo's slug: judged here (from any folder, as `-R` is today); the folder is another repo with hooks and nothing names a slug: `{ dir }`; else `{ slug, gated: ready or merge }` |
| `gh api` REST write to `repos/<o>/<r>/…` (`{owner}`/`:repo` filled from `GH_REPO`, else the folder's `origin`) | that slug | this repo: judged here (today's checks); else `{ slug, gated: the merge, auto-merge or mark-ready route }` |
| GitHub tool with `owner`/`repo` | that slug | this repo: judged here; else `{ slug, gated: merge, auto-merge, or draft false }` |

So a `gh pr merge <URL>` from any folder, and a `gh pr merge 7` in a folder with no hooks whose `origin` is a sibling
(a fresh `git init` plus `remote add`), are handed to the named repo's hooks (audit 1, finding 4). GraphQL is
unchanged: it names no repository, and its merges are already refused everywhere.

**Who already judges.** A run of `rules.mjs` started by Claude Code (no argument) judges its own repo and hands off. A
run started with `--judged <dir>…` (an argument, never an environment variable, so no settings file can switch handoffs
off; audit 1, finding 1) judges its own repo and treats the listed folders as judged by their own runs. Two callers
pass it:
- `judge()`, to each repo it hands off to: the list is this repo plus every target of this call.
- The launcher, when it runs every repo below the cwd: the list is the repos it runs plus the repo the session started
  in (whose own settings run it). When it runs the one repo the cwd is inside, it passes nothing, so that repo hands off.

**Running the targets** (PreToolUse only; PostToolUse and Stop have 15 s and hand off nothing):
- **Find it.** `{ dir }`: its git top folder with `.claude/hooks/rules.mjs`. `{ slug }`: every folder next to this repo
  (a child of this repo's parent folder) with `.git` and `.claude/hooks/rules.mjs` whose `origin` slug equals it. When
  several match (a second clone, an old checkout), every one runs and any refusal stands (audit 1, finding 7).
- **Skip** a found folder that is this repo or on the `--judged` list.
- **Not found.** A gated call on a repo with this repo's owner is refused (`prFlow`): "No copy of `<slug>` with its
  hooks sits next to this repo, so its rules cannot check this merge. Clone it next to this one." This holds in a
  `--judged` run too, so from the parent folder a gated call on a same-owner repo with no checkout is still refused
  (audit 1, finding 2). An ungated call, or another owner's repo, goes through as today.
- **In a `--judged` run**, a found folder not on the list (which the same command and the same code cannot give, since
  the caller found the same targets) is refused rather than run, so no run spawns another and nothing loops.
- **Run it.** `node <dir>/.claude/hooks/rules.mjs --judged <list>` with the same input on stdin and
  `CLAUDE_PROJECT_DIR=<dir>`. All of one call's handoffs end by hook start + 20 s: the deadline is
  `start + min(KIT_RULES_TIMEOUT_MS || 20000, 20000)`, a pure function the tests call directly, so no environment value
  can push a handoff past the 30 s that `.claude/settings.json` gives the hook (a timed-out PreToolUse hook lets the
  call through; audit 1, finding 3). The launcher's own limit stays 25 s.
- **Its answer.** Exit 2: its refusal lines join this one's, named by its folder. Exit 0: nothing; its observe notes
  stay in its own observe file and show at that repo's next PostToolUse (observe never blocks). Anything else (crash,
  signal, time out): refused (`hookError`), "the rule hooks of `<dir>` could not run", as the launcher does.

**Wrappers and `env`.** The wrapper loop in `bashChecks` becomes one loop that strips, in any order and any number of
times:
- `NAME=value` words (kept in `env`, which feeds `GH_REPO`, `GIT_AUTHOR_*` and the rest as today);
- `env` and its options in GNU and BSD (macOS) spellings: `-i`, `-`, `--`, `-0`, `-v`; with a value:
  `-u`/`--unset`, `-C`/`--chdir` (moves the command's folder), `-P`, `-L`, `-U`; `-S`/`--split-string`, whose string
  is split with `parseShell` and its words judged in place of the rest, keeping their dynamic marks;
- `sudo` with `-E`, `-H`, `-n`, `-S`, `--` and, with a value, `-u`, `-g`, `-C`, `-h`, `-p`, `-D`;
- `command` (`-p`), `exec` (`-c`, `-l`, `-a NAME`), `nohup`, `time` (`-p`), `nice` (`-n N`), and `timeout` (`-s SIG`,
  `-k DUR`, `--foreground`, `--preserve-status`, `-v`, then the duration word).

An option of `env`, `sudo`, `exec`, `nice` or `timeout` that is not on this list, followed later by a `gh` or `git`
word, is refused (`prFlow`, unreadable): the loop cannot tell whether it takes a value (audit 1, finding 5). Shells
inside a command (`bash -c`), `xargs` and `stdbuf` stay out of scope (queued).

## Acceptance criteria

Each is a test in `.claude/hooks/rules.test.ts`, written first and seen failing on `main` (`8cfdc72`). The tests add a
sibling repo next to the test repo (`<root>/sib`, origin `<root>/o/s.git`, slug `o/s`) with the same hooks and a
different trusted reviewer (`sam`), so a test can tell whose rules judged.

- AC1. From the test repo's folder, `gh api repos/o/s/pulls/7/merge -X PUT -f merge_method=merge`, the
  `ccr/auto_merge` route and `ccr/ready_for_review` are refused with no PASS on the sibling's head, refused with only
  `ann`'s PASS (the test repo's reviewer, not the sibling's), and let through with `sam`'s PASS on the head. The same
  for `repos/O/S/…` and `/repos/o/s/…`. `-f merge_method=squash` on the sibling route is refused.
- AC2. `gh pr merge 7 --merge -R o/s`, `GH_REPO=o/s gh pr merge 7 --merge`, `gh pr ready 7 -R o/s` and
  `gh pr merge https://github.com/o/s/pull/7 --merge` (from the test repo, and from a folder outside any repo) follow
  AC1's rule. `gh pr merge 7 --merge` in a folder with no hooks whose `origin` is `<root>/o/s.git` follows it too.
  `gh pr merge 5 --merge -R o/r` (this repo's own slug) is still judged here.
- AC3. `git -C ../sib push origin main`, `cd ../sib && git push -f origin x` and `git -C ../sib commit -m "x"` (no
  Checked: line, the sibling enforces it) are refused; `git -C ../sib push origin feature` is let through. The existing
  "another repo with no hooks" test passes unchanged.
- AC4. `mcp__github__merge_pull_request` with `owner: 'o', repo: 's'` follows AC1's rule. With a second sibling
  `o/rs` (`<root>/rs`, slug starting with the test repo's), a tool merge on `o/rs` from the test repo is handed to
  `rs`, and from `rs` a tool merge on `o/r` is handed to the test repo, not judged in `rs`.
- AC5. With no folder for it: `gh api repos/o/missing/pulls/1/merge -X PUT -f merge_method=merge`,
  `gh pr merge 1 --merge -R o/missing` and `gh pr merge https://github.com/o/missing/pull/1 --merge` (same owner,
  gated) are refused naming `o/missing`; `gh api repos/o/missing/issues/1/comments -f body=x` and
  `gh api repos/x/y/pulls/1/merge -X PUT -f merge_method=merge` (another owner) go through as today.
- AC6. A sibling whose `rules.mjs` exits 1, and one that sleeps past the deadline (`KIT_RULES_TIMEOUT_MS=500`), make a
  gated sibling call refused, naming the folder. The deadline function gives start + 20 000 for
  `KIT_RULES_TIMEOUT_MS` unset, `999999` and `abc`, and start + 500 for `500`.
- AC7. `KIT_RULES_HANDOFF=1` (or any environment value) alone changes nothing: AC1's no-PASS merge is still refused.
  With `--judged <sib>`, the hook does not run `sib` and exits 0 for AC1's no-PASS merge; with `--judged` naming only
  the test repo, it refuses it (found, not judged, not run). Two folders with origin `o/s`, one passing and one
  refusing: refused.
- AC8. The launcher, run from the parent folder, passes `--judged` with every repo it runs (and `CLAUDE_PROJECT_DIR`'s
  repo); AC1's no-PASS merge from there is refused once, by `sib`; and `gh api repos/o/missing/pulls/1/merge -X PUT
  -f merge_method=merge` from there is refused naming `o/missing`. Run from inside the test repo, it passes no
  `--judged` and the test repo hands off.
- AC9. Wrappers: refused: `env X=1 git push -f origin feature`, `X=1 env Y=2 git push origin main`,
  `env -u FOO git push --force`, `env -P /usr/bin git push -f origin x`, `env -L 0 git push -f origin x`,
  `env -S 'X=1 git push -f origin x'`, `env -S 'gh pr merge 5 --squash'`, `env -C ../sib git push origin main`,
  `env -i gh pr merge 5 --squash`, `env GH_REPO=o/s gh pr merge 7 --merge` with no PASS, `sudo -u root git push -f
  origin x`, `sudo -E -- git push -f origin x`, `nice -n 5 git push -f origin feature`,
  `timeout 60 git push -f origin x`, `timeout -s KILL 60 git push -f origin x`, `env --bogus git push origin feature`
  (unknown option); `env GIT_AUTHOR_NAME=Bob git commit -m "x\n\nChecked: lint"` (identity). Let through:
  `env X=1 git push origin feature`, `timeout 60 git push origin feature`.
- AC10. Every test that passes on `main` passes unchanged (`bun test ./.claude/hooks/`), `rules.mjs --check` exits 0,
  and `rules.mjs`, `launch.mjs`, `rules.test.ts` are byte-identical in all four repos (sha256 in each PR body).
- AC11. Verify, like a person, in this cloud container from `/home/user/automataframework`: the real hook, fed (not
  run) `gh api repos/AutomataFramework/AutomataFrameworkSite/pulls/<an open PR>/merge -X PUT -f merge_method=merge`,
  is refused naming the missing PASS; fed the same for a PR whose head carries the reviewer's PASS, it exits 0. Timed,
  under 20 s. The PR body names each repo's commit the walk ran at.

## Plan

| # | Unit | Waits on | Files | Output | Check |
|---|---|---|---|---|---|
| 1 | Tests first | plan audit PASS, spec merged | `rules.test.ts` (Framework) | failing tests | AC1-AC9 fail on `main` |
| 2 | Handoff and wrappers | 1 | `rules.mjs`, `launch.mjs` (Framework) | the change | AC1-AC10 pass, AC11 run |
| 3 | Copy to Examples, Editors, Site | 2 | the same three files | byte-identical copies | AC10 in each, CI green |
| 4 | Review | 3 | none | one review over all four PRs | PASS |
| 5 | Merge | 4, CI green | none | merged, read back | `main` green |
| 6 | Drop the two ask entries | 5 and the allow-rules PRs merged | `.claude/settings.json`, `permissions.test.ts` (all four) | the entries gone | `permissions.test.ts` changed first and seen failing; same reviewer rechecks |
| 7 | Cloud setup script | 6 | none: tell the coordinator the user-level lists lose the same two entries (the allow-rules thread's unit 7) | message | read back by that thread |
| 8a | Upstream source | 5 | `mcthaydt/McThayDT-Website` (base `main` `a04640b`, kit base 9): `content/kits/hooks/{rules.mjs,launch.mjs,rules.test.ts}` copied from Framework; `content/kits/versions.json` base 10; `npm run kit:build` regenerates `dist/kit/` (its `hooks/`, `apps/.claude/hooks/`, `games/.claude/hooks/`, `kit-version.json` files, `versions.json`); `tests/unit/kit-build.test.ts` shipped hook case count (47 now) raised by the cases added | one PR, as #114 did | `npm run check`, `npm test`, `npm run kit:build`; sha256 of the three files in `content/kits/hooks/` and each `dist/kit/**/hooks/` equals Framework's |
| 8b | Upstream kit | 8a merged | `mcthaydt/claude-md-kit` (base `main` `1947b3a`, base 9): the `dist/kit/` files of 8a, as kit #9 did | one PR | the same sha256; its own CI |

One PR per repo, one reviewer over the four AutomataFramework PRs (as for #32); the upstream PRs copy reviewed files
byte for byte and carry their sha256. Upstream bases: kit #9 and Website #114 (merged 17:26 UTC) already carry #32's
fail-closed fix: the kit's `hooks/rules.mjs` and `apps/.claude/hooks/rules.mjs` read sha256 `063697390baa…`, the same
as Framework `main`, so this change applies on top with nothing else dragged in (audit 1, finding 8, measured
18:57 UTC). Framework has three open PRs today (#36, #38, #39), so this spec's PR and unit 2's PR each open when a
place frees; the plan audit reads the pushed commit. Unit 6 rides in unit 2's PRs if the allow-rules PRs have merged
by then, else it is its own small lane 3 PR with the same reviewer.

## Reaches

Graphify (Framework, index `1899fb5`): `rules.mjs` has no importers but `rules.test.ts`; it runs as the hook command
in `.claude/settings.json` and from `launch.mjs` (user-level launcher). Changed: `bashChecks`, `apiChecks`,
`mcpChecks`, `judge`, the argument handling at the bottom of `rules.mjs`, `launch.mjs` `runRepoHooks`. Every Bash and GitHub-tool call of every session in all four repos
passes through it. No product code, journeys or screens.

## Not in scope

`-X DeLeTe` (allow-rules nit 4), observe-only `merges`/`git/refs` writes, the extra GraphQL mutations queue item, the
self-PASS queue item, `bash -c '…'`, `xargs`, `stdbuf` and other commands that run a command (queued), `git push` from
a folder with no hooks (GitHub's `main` ruleset refuses a push to `main` and a force-push there), and a CI check in the
hooks (GitHub's ruleset does that). Another owner's repo is left to its own setup.
