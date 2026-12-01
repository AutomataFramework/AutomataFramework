# Sibling-repo hooks: implementation audit 1

Current task: lane 3 review of the sibling-repo hooks build (one reviewer over four pull requests).
Last commit: none by the reviewer (this file sits in the project files; the reviewer may push only to its own branch).
Next step: the builder fixes the five Important findings; the same reviewer rechecks only the fix diff.
Open decisions: none for the owner. One for the coordinator: plan unit 7 waits (Pre-existing 1).

Verdict: **FAIL: 5 important.** Written 2026-12-01T19:33Z (`date -u`). Reviewer: Fable 5.2, medium.

## What was examined

- Spec: Framework `docs/superpowers/specs/2026-12-01-sibling-repo-hooks-design.md` at `0891b8a`.
- Read in full: Examples #37 at `5c304ef` (diff against `main` `db30599`: `rules.mjs`, `launch.mjs`, `rules.test.ts`,
  `permissions.test.ts`, `settings.json`).
- Matched by sha256 (measured with `git show <head>:<file> | sha256sum`), all five files equal in all four heads:
  Framework #44 `f6dd03c`, Examples #37 `5c304ef`, Editors #17 `c54e2da`, Site #143 `f263cd8`.
  `rules.mjs` `c976f0e2897f9eff`, `launch.mjs` `b7984ee0094f6262`, `rules.test.ts` `3420bf241c548a0f`,
  `permissions.test.ts` `58be9e010760b8c4`, `settings.json` `92dcfdca30985b7e`. Each diff touches only those five files.
- Ran at `5c304ef`: `bun test ./.claude/hooks/` 70 pass, 0 fail (54 s). Then 57 probe commands through the real hook in
  the tests' own throwaway repo pair (test repo `o/r` trusting `ann`, sibling `o/sib` trusting `sam`, sibling #7 with no
  PASS, own #7 with `ann`'s PASS). The probe file was deleted after; nothing was committed.
- Graphify (Framework index `1899fb5`, Examples index `ce98603`): `rules.mjs` has no importer in the graph; its only
  caller is `rules.test.ts` and the hook commands. `## Reaches` names every changed symbol. No caller is left out.
- CI on the four heads: green, except Framework's `browser` job still running when read.
- Commits: authored and committed by McThayDT, each with a `Checked:` line; bodies end "Requested by **McThayDT**"; no
  live-state file on the branch.

## What holds

- Fail-closed handoff: a sibling that exits 1, hangs, or hangs in a grandchild process is refused. Measured: the call
  is refused after 20 047 ms with `KIT_RULES_TIMEOUT_MS=abc`, 20 048 ms with `0`, 20 041 ms with `-1`, 742 ms with `700`.
  So a non-number gives 20 s and nothing pushes it past 20 s (AC6).
- Refused with no sibling PASS, as they should be: `-R o/sib`, `--repo=o/sib`, `-Ro/sib`, `-R github.com/o/sib`,
  `-R https://github.com/o/sib`, quoted and upper-case slugs, `GH_REPO=` and `env GH_REPO=`, a pull request URL,
  `cd ../sib &&`, `cd ..; cd sib`, `(cd ../sib; …)`, `env -C ../sib`, `{owner}/{repo}` filled from the folder or
  `GH_REPO`, a full `https://api.github.com/…` route, a trailing slash, `%6derge`, `/./` and `/../` in the route,
  `-XPUT`, `--method=PUT`, `--hostname`, `--admin`, `--squash`, `env -S"…"`, `env -iu`, `nohup`, `exec -a`,
  `timeout -k 5 60`, `nice`, `git -C ../sib -c … push -f`, `git --git-dir=../sib/.git push -f`; and from the parent
  folder: `-R`, `cd sib &&`, `git -C sib push -f`, the `gh api` merge route. Controls with `sam`'s PASS go through.
- `--judged` is an argument only; an environment value changes nothing (AC7, test read and passing).
- The two changed assertions (`GH_REPO=o/other …` and `repos/{owner}/other/…` now refused): accepted. AC5 requires a
  gated call on a same-owner repo with no copy to be refused, so AC10's "unchanged" cannot hold for these two; the body
  names them and adds the other-owner case that keeps the old result.

## Findings

**1. Important. UNIT: `rules.mjs` `unwrap` (line 341).**
REQUIREMENT: spec, "Wrappers and `env`": `-C`/`--chdir` moves the folder for `env`; for `sudo`, `-C` is an option with
a value that is stripped.
REASON: `-C` moves the folder for every wrapper, so `sudo -C 3 …` is judged in a folder that does not exist and no
check runs.
EVIDENCE: `sudo -C 3 git push -f origin main` exits 0; `sudo -C 3 gh pr merge 7 --squash` exits 0.
EXPECTED: both refused (force-push and default-branch push; squash and the gate).
FIX: move the folder only when the wrapper is `env`. Add both commands to the AC9 test. Files: `rules.mjs`,
`rules.test.ts`.

**2. Important. UNIT: `rules.mjs` `unwrap` (line 346).**
REQUIREMENT: spec: an unknown option of `env`, `sudo`, `exec`, `nice` or `timeout` is refused. `command` and `time`
are not on that list. AC10: what passes on `main` still passes.
REASON: an unknown option of `command` or `time` is refused too, so everyday read-only commands are refused, with a
message that names the wrong wrappers.
EVIDENCE: `command -v git`, `command -v gh >/dev/null && echo ok` and `time -v git status` exit 2 ("an option of env,
sudo, nice or timeout they do not know"). On `main` they exit 0.
EXPECTED: `command -v`/`-V` (it runs nothing) goes through; the refusal covers only the five wrappers the spec names.
FIX: add `-v` and `-V` to `command`'s flags as "runs nothing" (stop reading the command there), and refuse an unknown
option only for the five named wrappers. Add a test. Files: `rules.mjs`, `rules.test.ts`.

**3. Important. UNIT: `rules.mjs` `bashChecks` (line 387, and `args.shift()` below it).**
REQUIREMENT: spec Outcome: `gh pr merge -R <other>` is judged by that repo's hooks.
REASON: the subcommand is read as the first word after `pr`. `gh` accepts `-R` before it (`gh pr -R
automataframework/automataframework view 42 --json number` answers `{"number":42}`), so the handoff is marked ungated
and the sibling's run sees the subcommand `-R` and checks nothing.
EVIDENCE: `gh pr -R o/sib merge 7 --merge` and `gh pr --repo o/sib merge 7 --merge` exit 0 with no PASS on the sibling.
The same spelling on this repo's own slug skips the gate on `main` too; this build inherits it in the new line.
EXPECTED: refused without the sibling's PASS; own-repo spelling gated as `gh pr merge` is.
FIX: read the subcommand as the first word after `pr` that is not `-R`/`--repo` or its value, in one place used by both
the handoff and the own-repo checks. Add both spellings to the AC2 test. Files: `rules.mjs`, `rules.test.ts`.

**4. Important. UNIT: `rules.mjs` `handOff` (line 560).**
REQUIREMENT: spec, "Its answer. Exit 2": the sibling's refusal stands. The launcher already does this (`r.status === 2`
sets code 2 whatever was printed).
REASON: the refusal is carried only by the sibling's stderr lines, so a sibling that exits 2 and prints nothing refuses
nothing.
EVIDENCE: with the sibling's `rules.mjs` set to `process.exit(2)`, `gh api -X PUT repos/o/sib/pulls/7/merge -f
merge_method=merge` exits 0.
EXPECTED: exit 2.
FIX: when a sibling exits 2 with no lines, add one line ("the rule hooks of `<dir>` refused this call"). Add it to the
AC6 test. Files: `rules.mjs`, `rules.test.ts`.

**5. Important. UNIT: the four pull request bodies.**
REQUIREMENT: AC10 (sha256 in each body); CLAUDE.md "Hashes are measured, never typed".
REASON: the bodies list the hashes of the files on `main`, before the change.
EVIDENCE: every body says `rules.mjs` `063697390baaa6c6`, `launch.mjs` `8e3f20eacdb031f7`, `rules.test.ts`
`c76387d0212bc0e4`, `permissions.test.ts` `d05685f120395b03`, `settings.json` `7d3fc7da4b9166cd`. Those are
`origin/main`'s. The heads measure `c976f0e2897f9eff`, `b7984ee0094f6262`, `3420bf241c548a0f`, `58be9e010760b8c4`,
`92dcfdca30985b7e`.
EXPECTED: the bodies carry the hashes of the pushed files. The files themselves are byte-identical in all four.
FIX: after the fix commit, measure again and edit the four bodies (and check each last line after the edit). No file
changes.

**Nit 1. `gh pr merge --merge` with no number in a folder with no hooks whose origin is a sibling.** The sibling's run
reads the pull request of the sibling checkout's current branch (`gateChecks` runs in the sibling's root), which may
not be the folder's branch. Read from the code, not run. Fix when next touched: refuse a number-less merge or ready
from a folder that is not this repo.

**Nit 2. `WRAPPERS[w[0]]` is a plain object lookup**, so a first word such as `constructor` is taken for a wrapper.
No real command has such a name. Use `Object.hasOwn`.

**Pre-existing 1 (hold plan unit 7 on this). The cloud launcher judges nothing.** The cloud setup script's user-level
hook runs `node <first repo>/.claude/hooks/rules.mjs --find-repo` with `CLAUDE_PROJECT_DIR=/home/user`. `rules.mjs` has
no `--find-repo` (neither on `main` nor in this build), `/home/user` is not a git repo, so `context()` returns null and
the hook exits 0 for everything. EVIDENCE: fed `git push -f origin main` with `cwd` in Examples, the installed command
exits 0, where the same input with `CLAUDE_PROJECT_DIR` set to a repo is refused twice; and in this cloud thread
`git -C /home/user/automataframeworkexamples commit --dry-run -m "probe with no checked line"` was not refused by the
live hook. So in a cloud thread started in `/home/user` the two ask entries are today the only brake on a `gh api`
merge route. The repo `settings.json` change is safe (it loads only in a session started inside one repo, where the
repo's own hooks run), but unit 7 (dropping the two entries from the cloud setup script's user-level list) must wait
until the setup script runs the real launcher (`launch.mjs`, as `rules.mjs --install-user` installs it) and a cloud
thread shows a refusal. AC11 fed the hook by hand, which is why it did not see this.

**Pre-existing 2.** `pushd ../sib && gh pr merge 7 --merge` exits 0 (only `cd` moves the folder), judged as this
repo's #7.

**Pre-existing 3.** `export GH_REPO=o/sib; gh pr merge 7 --merge` exits 0 (only a `GH_REPO=` prefix on the same command
is read), judged as this repo's #7.

**Pre-existing 4.** `/usr/bin/env gh pr merge 7 --merge -R o/sib` exits 0: a wrapper or `gh`/`git` given with a path
is not recognised.

**Pre-existing 5.** `gh api -X PUT repositories/123/pulls/7/merge -f merge_method=merge` exits 0: `GATED_REST` (line
412) reads `repositories/<id>` as owner `repositories`, another owner. GitHub serves numeric-id routes; the cloud proxy
refuses them, the owner's Mac would not.

## Not checked

The upstream kit pull requests (units 8a, 8b) are not open yet. AC11's walk was not repeated against live pull
requests; the handoff was exercised only with the tests' stand-in `gh`. Framework's `browser` job had not finished.
