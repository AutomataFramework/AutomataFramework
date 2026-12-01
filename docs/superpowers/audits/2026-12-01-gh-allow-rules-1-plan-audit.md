- Current task: plan audit of the GitHub allow rules spec (lane 3), Framework draft PR #35.
- Last commit: b6745b0 (examined); main at 60a02f8 (2026-12-01 18:20 UTC from `date -u`).
- Next step: the builder thread "Add GitHub allow rules to repos" fixes the Important findings; this auditor rechecks the fix diff only.
- Open decisions: none for the owner. The cloud environment edit (finding 6) shows its own approval prompt.

# Plan audit 1: GitHub allow rules in the four repos

**b6745b0 FAIL: 6 important**

Examined: `docs/superpowers/specs/2026-12-01-gh-allow-rules-design.md` at `b6745b0` (AutomataFramework/AutomataFramework, draft
#35, head `claude/project-thread-il8i95`). Read against `REVIEW.md`, `.claude/settings.json`, `.claude/hooks/rules.mjs` and
`rules.json` from `main` 60a02f8. Graphify (Framework, built at 60a02f8): `rules.mjs` has no call-linked tests, only the
co-named `rules.test.ts` (weak link); the new `permissions.test.ts` is the only check that pins the block.

Method: each case below was fed to the real hook as a PreToolUse event
(`printf '<event json>' | CLAUDE_PROJECT_DIR=$PWD node .claude/hooks/rules.mjs`, at 60a02f8). Exit 0 means the hook lets it
through, so with the planned allow rule it would run with no prompt. The ruleset and environment facts were read from GitHub
and the environment API at 18:19 UTC.

| Command fed to the hook | Exit |
|---|---|
| `gh api -X PUT repos/AutomataFramework/AutomataFramework/rulesets/1 -f enforcement=disabled` | 0 |
| `gh api -X PUT repos/AutomataFramework/AutomataFramework/pulls/$N/merge -f merge_method=merge` | 2 (fail-closed refusal) |
| `gh api repos/AutomataFramework/AutomataFramework/issues/35/comments -f body="b6745b0 PASS"` | 0 |
| `gh repo edit --default-branch dev` | 0 |
| `gh api -X PATCH repos/AutomataFramework/AutomataFramework -f default_branch=dev` | 0 |
| `gh pr merge 35 --merge --admin` | 0 (`bypassFlags` is observe; #35 is lane 1) |
| `gh api -X "DELETE" repos/AutomataFramework/AutomataFramework/rulesets/28211752` | 0 |

What holds: the fail-closed refusal fits the allow rules (the hook runs first and its exit 2 stands; the spec says so and
its advice is right). The merge gate (`gateChecks`: PASS on the head for lane 2 and 3, merge commit, live file gone) runs
for both `gh pr merge` and the gated `gh api …/pulls/N/merge` routes, so an allow rule on those does not skip review by
itself. AC4's premise is true today: `.claude/settings.json` on `main` has the same sha256 prefix `f61326f92a6885d2` in all
four repos (Fw 60a02f8, Ex 5e88b61, Ed ddd3c99, Site 76653fd). The six findings are the ways around that gate the plan
opens or leaves open.

## Findings

**1. Important. Unit: the `allow` and `ask` lists.** REQUIREMENT: owner card 16:53 UTC and the spec's own Outcome ("a
merge without its review … is still refused"); `gh repo edit` and `gh api` are allowed with only `--visibility` and DELETE
asked. REASON: moving the default branch moves GitHub's review gate off `main`. EVIDENCE: Framework ruleset 28211752
`main` targets `~DEFAULT_BRANCH` (`deletion, non_fast_forward, pull_request, required_status_checks, merge_queue`, no
bypass actors); the hook passes both `gh repo edit --default-branch dev` and `gh api -X PATCH repos/… -f
default_branch=dev` (exit 0). EXPECTED: changing the default branch still asks. FIX: add to `ask`
`"Bash(gh repo edit *--default-branch*)"` and `"Bash(gh api *default_branch*)"`; AC2's test asserts both. Files: the spec,
then `.claude/settings.json` and `permissions.test.ts` in each repo.

**2. Important. Unit: the `gh api` allow rules.** REQUIREMENT: same as 1, and lane 3 ("CI workflow files", branch rules are
how merges are gated). REASON: a ruleset or branch protection write on this org is allowed with no prompt and the hook does
not look at it. EVIDENCE: `gh api -X PUT …/rulesets/1 -f enforcement=disabled` exits 0. The cloud token cannot write
rulesets (setup notes), but the owner's Mac token can, and the spec's block goes there too. EXPECTED: any ruleset or
protection call asks. FIX: add `"Bash(gh api *rulesets*)"` and `"Bash(gh api *protection*)"` to `ask` (reads asking too is
acceptable: they are rare). Same files as 1.

**3. Important. Unit: the DELETE ask rules.** REQUIREMENT: the spec's "Ask, not allow, for what is hard to undo". REASON:
the four spellings are easy to miss: `-X "DELETE"`, `-X 'DELETE'`, `-X delete`, `--method=delete`, `-XDelete` all match no
ask rule and fall to the allow rule. The spec names only the lower-case gap. EVIDENCE: the hook passes `gh api -X "DELETE"
…/rulesets/28211752` (exit 0); the patterns are literal substrings of the command text. EXPECTED: every DELETE spelling
asks. FIX: replace the four DELETE entries with `"Bash(gh api *DELETE*)"`, `"Bash(gh api *delete*)"`,
`"Bash(gh api *Delete*)"` (a path that merely contains "delete" asking is fine), and add `-X "DELETE"` and `-X delete` to
AC5's person's run, since the matcher's handling of quotes is not documented and only a real session can show it. Same
files as 1.

**4. Important. Unit: `Bash(gh api * repos/AutomataFramework/*)` and its lower-case twin.** REQUIREMENT: AC2 ("No allow rule
… matches `gh api` without the org path") and the spec's "narrowed to the org". REASON: the leading `*` makes the org path a
substring match anywhere in the command, so any `gh api` call with ` repos/AutomataFramework/` somewhere in a field is
allowed: `gh api graphql -f query='… repos/AutomataFramework/x …'`, `gh api -X PATCH orgs/AutomataFramework -f note="
repos/AutomataFramework/x"`, `gh api user/repos -f d=" repos/AutomataFramework/"`. AC2's test cannot see it, because the
entry is in the list it pins. EXPECTED: the endpoint itself must be on this org. FIX: drop both `*`-first entries and write
flags after the endpoint (`gh api repos/AutomataFramework/x -X PUT …`, which gh accepts); AC2's test asserts every `gh api`
allow entry starts `Bash(gh api repos/AutomataFramework/` or `Bash(gh api repos/automataframework/`. Tell writer threads in
the spec's "How Claude Code reads these rules" that the endpoint goes first or the call asks. Same files as 1.

**5. Important. Unit: "On the owner's Mac".** REQUIREMENT: "nothing lets a merge skip review" (coordinator brief), the
Hooks rule. REASON: a Mac session started in the parent folder (`/Users/mcthaydt/Developer/Business/Automata`) loads no
repo hooks; with this block in `~/.claude/settings.json` and no user-level hook launcher, `gh pr merge` runs with no hook
and no prompt. The review gate lives only in the hooks (the rulesets' `pull_request` rule is not the kit's PASS line). The
setup notes record that `rules.mjs --install-user` was blocked on the Mac and do not record it installed since. EXPECTED:
the Mac gets the allow block only where the hooks run. FIX: the spec makes the Mac paste conditional, first step: confirm
the user-level launcher is in `~/.claude/settings.json` (`grep -c 'rules.mjs' ~/.claude/settings.json` gives 1 or more);
if it is not, the owner's message installs it first (`node <repo>/.claude/hooks/rules.mjs --install-user`) or gives the
block without `gh pr merge` and the `gh api` entries. Files: the spec only.

**6. Important. Unit: "How threads are scoped".** REQUIREMENT: a plan step must be doable by whoever it names. REASON: the
coordinator's thread-start tool cannot choose a thread's repos, so "start a writer thread with only the repo it writes to"
cannot happen; and the section's picture of cloud threads is incomplete. EVIDENCE (measured in this thread): the cloud
environment `AutomataFramework` (env_016tq3eQdjQQnmSEkUW19vZj) attaches all four repos and starts sessions in `/home/user`;
its setup script already writes the user-level `~/.claude/settings.json` with the rule-hook launcher
(`for f in "$CLAUDE_PROJECT_DIR"/*/.claude/hooks/rules.mjs … --find-repo`) on PreToolUse, PostToolUse, SessionStart and
Stop, plus a `permissions.allow` list (`add_repo`, `send_message`). So every cloud thread already runs the hooks, and the
repo allow rules never load in it. EXPECTED: the plan reaches cloud threads where they read settings. FIX: delete the
coordinator sentence and the "Not in scope … thread prompt change" line. Add plan unit 7 (waits on 6): extend the setup
script's Python to merge the same `allow` and `ask` lists into `~/.claude/settings.json` `permissions` (append if absent,
like the existing `add_repo` loop), applied with `update_environment`, which shows the owner its own approval prompt; the
owner's 16:53 card covers the intent. Check: a fresh cloud thread runs `gh api repos/AutomataFramework/AutomataFramework`
with no prompt, and its `~/.claude/settings.json` holds the lists (read back). Repo copies stay for sessions started inside
one repo. Files: the spec; the environment's setup script after merge.

**7. Nit. Unit: `Bash(gh pr merge *)`.** `--admin` is only observed by the hook (`bypassFlags` observe, owner card 16:04),
so `gh pr merge N --merge --admin` runs with no prompt (exit 0 above). The rulesets list no bypass actors, so GitHub refuses
it today. FIX: add `"Bash(gh pr merge *--admin*)"` to `ask`.

**8. Nit. Unit: `gh secret set`, `gh variable set`, `gh repo edit`, `gh pr merge` rules.** Unlike `gh api`, these are not
narrowed to the org (`-R other/repo` is allowed). The token's reach bounds it; say so in the spec's least-privilege line, or
accept as is.

**9. Nit. Unit: plan row 4.** Editors has four open pull requests now (#8, #9, #10, #11), not two; the wait is "Editors under
three", not "#9 and #11 merge".

**10. Pre-existing. Unit: `rules.mjs` verdict trust.** Every session posts to GitHub as `mcthaydt`, and `mcthaydt` is the only
`prFlow.reviewers` login, so any session can post `<sha> PASS` on its own pull request (the hook passes the comment call,
exit 0). The allow rules make that promptless on the Mac. Not this plan's to fix (lane 3 hook change); queue it.

## What the fix round must show

The revised spec lists the new `ask` entries (1, 2, 3, and 7 if taken), drops the `*`-first `gh api` entries (4), makes the
Mac paste conditional on the launcher (5), and replaces the scoping section with the environment unit (6). The recheck
reads only that diff.

## Recheck at 01d47b5 (fix diff b6745b0..1821865; 01d47b5 adds only this audit and the live-state line)

**01d47b5 PASS**

1. Fixed: `gh api *default_branch*` and `gh repo edit *--default-branch*` ask; AC2 asserts them.
2. Fixed: `gh api *rulesets*` and `gh api *protection*` ask.
3. Fixed: the three delete casings replace the four spellings; AC6 runs `-X DELETE`, `-X "DELETE"` and `-X delete`.
4. Fixed: the `*`-first entries are gone; AC2 requires every `gh api` allow entry to start with the org path; writer threads are told to put the endpoint first.
5. Fixed: the Mac paste is conditional on the user-level launcher, with the install command or a reduced block as fallback.
6. Fixed: the scoping section is replaced by unit 7 (the environment's setup script through `update_environment`) and AC5; the coordinator line is gone.
Nits 7, 8, 9 taken. Finding 10 is listed out of scope and queued. No new problems in the fix diff.
