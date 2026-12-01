# GitHub allow rules in the four repos

Lane 3 (`.claude/`). Owner's word: decision card 2026-12-01 16:53 UTC (`owner-rules.md`): "Add permission allow
rules for merges and GitHub commands (`gh pr merge`, `gh api`, `gh secret set`, `gh variable set`, `gh repo edit`) in
all four repos and on the owner's Mac. Purchases, card entry and sign-ins stay with the owner."
Plan written by the builder thread (Opus 5.5, medium): the coordinator put plan and build in one thread. The plan audit
and the review are fresh threads. Revised after plan audit 1 (FAIL, 6 important).

## Outcome

Sessions stop asking before `gh pr merge`, `gh api` calls whose endpoint is on this org's repos, `gh secret set`,
`gh variable set` and `gh repo edit`. The rule hooks still judge every one of those calls first, so a merge without its
review, a squash, or a `gh api` call the hooks cannot read is still refused. What moves or switches off the review gate
itself (the default branch, rulesets, branch protection, `--admin`) and what deletes still asks.

This reaches two places: the repos' `.claude/settings.json` (sessions started inside one repo, on the Mac or in the
cloud) and the cloud environment's setup script (every cloud thread, which starts in the parent folder). The owner's
Mac (`~/.claude/settings.json`) is the owner's own edit (memory, card 16:53 UTC); this spec gives the block and the one
condition for pasting it, and changes nothing on the Mac.

## How Claude Code reads these rules (docs, code.claude.com/docs/en/permissions)

- `Bash(x *)` and `Bash(x:*)` are the same trailing wildcard; `*` may also sit mid-pattern. Treat matching as
  case-sensitive on the command text as written, quotes included (the docs do not say otherwise for Bash).
- Shell lists (`&&`, `;`, `|`, newlines) are split: every part must be allowed, so `gh api … && rm -rf x` still asks.
- Order is deny, then ask, then allow; the first match decides.
- A `PreToolUse` hook runs before the permission check, and "a call that a PreToolUse hook blocked stays blocked".
  An allow rule only removes the prompt. Every hook refusal stands, including the fail-closed rule that refuses a
  `gh api` call with a shell variable outside double quotes (Framework #32): the allow rule does not change that, and
  the refusal's advice (write it out, or a variable in double quotes) still applies.
- `.claude/settings.json` is read only from the session's primary working directory, with no parent fallback; the
  user-level `~/.claude/settings.json` is read everywhere.
- **For writer threads:** put the `gh api` endpoint first and flags after it (`gh api repos/AutomataFramework/x -X PUT
  -f …`, which `gh` accepts). A call written with flags before the endpoint still asks.

## Rules (the same block in all four repos and in the setup script)

```json
"permissions": {
  "allow": [
    "Bash(gh pr merge *)",
    "Bash(gh api repos/AutomataFramework/*)",
    "Bash(gh api repos/automataframework/*)",
    "Bash(gh secret set *)",
    "Bash(gh variable set *)",
    "Bash(gh repo edit *)"
  ],
  "ask": [
    "Bash(gh api *DELETE*)",
    "Bash(gh api *delete*)",
    "Bash(gh api *Delete*)",
    "Bash(gh api *default_branch*)",
    "Bash(gh api *rulesets*)",
    "Bash(gh api *protection*)",
    "Bash(gh repo edit *--default-branch*)",
    "Bash(gh repo edit *--visibility*)",
    "Bash(gh pr merge *--admin*)",
    "Bash(gh api *pulls/*/merge*)",
    "Bash(gh api *auto_merge*)",
    "Bash(gh api *--input*)",
    "Bash(gh api *visibility*)",
    "Bash(gh api *private*)",
    "Bash(gh api */transfer*)",
    "Bash(gh api *releases*)",
    "Bash(gh api *tags*)",
    "Bash(gh api *force*)",
    "Bash(gh api *..*)"
  ]
}
```

- **`gh api` narrowed to the org, by endpoint.** Both entries start with the endpoint, so only a call whose first
  argument is a path on this org is allowed; both spellings of the org, since GitHub paths ignore case and sessions
  write both. Everything else still asks: flags-first calls, `gh api graphql` (refused in the cloud anyway; merges go
  through `gh pr merge`), `user/…`, `orgs/…` and other owners' repos.
- **Ask, not allow, for what is hard to undo or moves the gate.** Any `gh api` call containing "delete" in any of its
  three casings (a delete in every spelling: `-X DELETE`, `-X "DELETE"`, `-XDELETE`, `--method=delete`; a path that
  merely contains "delete" asking too is fine). A default-branch change (it moves the `main` ruleset, which targets
  `~DEFAULT_BRANCH`, off `main`). Any ruleset or branch-protection call, reads included (they are rare). A visibility
  change (an owner call, 16:47 UTC). `gh pr merge --admin` (`bypassFlags` is observe, card 16:04 UTC). Ask, not
  deny, so the owner can still say yes.
- **Added after implementation audit 1.** A `gh api` merge or auto-merge on any repo asks: from one repo's folder
  the hooks do not gate another repo's `pulls/N/merge` or `ccr/auto_merge` (only `gh pr merge -R` is), so until the
  queued cross-repo hook item lands, the `gh api` merge routes ask everywhere and `gh pr merge` stays promptless. Once
  that hook gate merges, the two entries can go. Also asking: `--input` (a body the rules cannot read), `visibility`
  and `private` (a visibility change through fields), `/transfer`, `releases` and `tags` (a release or tag is asked by
  name, CLAUDE.md), `force` (`-F force=true` ref moves) and `..` paths.
- **Not narrowed, bounded by the token.** `gh pr merge`, `gh secret set`, `gh variable set` and `gh repo edit` take
  `-R other/repo`; the token's reach (this org on the cloud token, the owner's account on the Mac) bounds them.
- **Unchanged.** Everything else in `settings.json` (env, hooks) stays byte for byte. Purchases, card entry and sign-ins
  are not `gh` commands and get no rule.

Pattern: least privilege with an explicit ask-list for the dangerous verbs (allow-list plus guard), and one source of
truth: the block is identical in all four repos and the setup script, and a test pins the repo copies.

## Cloud threads: the environment's setup script

The cloud environment `AutomataFramework` attaches all four repos and starts sessions in `/home/user`, so no repo's
`.claude/settings.json` loads there. Its setup script already writes the user-level `~/.claude/settings.json`: the
rule-hook launcher on PreToolUse, PostToolUse, SessionStart and Stop, and a `permissions.allow` list (`add_repo`,
`send_message`). So every cloud thread already runs the hooks, and that file is where its allow rules must go.
Unit 7 extends the script's Python to merge the same `allow` and `ask` lists into `permissions` (appending each entry
when absent, like the existing `add_repo` loop), applied with `update_environment`, which shows the owner its own
approval prompt; the owner's 16:53 UTC card covers the intent.

## On the owner's Mac (owner's own edit, conditional)

A Mac session started in the parent folder (`/Users/mcthaydt/Developer/Business/Automata`) loads no repo hooks, and the
review gate lives only in the hooks. So the block goes into `~/.claude/settings.json` only where the hooks run there:
1. Check the user-level launcher: `grep -c 'rules.mjs' ~/.claude/settings.json` gives 1 or more.
2. If it does, merge the `allow` and `ask` lists into `permissions`.
3. If it does not, the thread's final message gives the owner `node <repo>/.claude/hooks/rules.mjs --install-user`
   first, or the block without `Bash(gh pr merge *)` and the two `gh api` entries.
Nothing is written to the Mac by this work.

## Acceptance criteria

- AC1. `.claude/settings.json` in each of the four repos holds exactly the `allow` and `ask` lists above, in that
  order. Test: `.claude/hooks/permissions.test.ts` (new, identical in all four repos), written first and seen failing
  on `main`.
- AC2. No allow rule is broader than the list: the test fails on any `gh api` allow entry that does not start
  `Bash(gh api repos/AutomataFramework/` or `Bash(gh api repos/automataframework/`, any bare `Bash(gh *)` /
  `Bash(gh:*)` / `Bash(*)`, and any `deny` entry (there is none). It asserts the default-branch, ruleset, protection,
  `--admin` and the three delete ask entries by name.
- AC3. Every other key in `settings.json` is unchanged: `git diff main -- .claude/settings.json` adds only the
  `permissions` key; the existing hook tests (`bun test ./.claude/hooks/`) and `node .claude/hooks/rules.mjs --check`
  pass unchanged in each repo.
- AC4. The four `settings.json` files are byte-identical after the change, as they are today (sha256 measured on
  each head and written in the pull request body).
- AC5. Cloud: after unit 7, a fresh cloud thread's `~/.claude/settings.json` holds both lists (read back), and it runs
  `gh api repos/AutomataFramework/AutomataFramework` with no prompt.
- AC6. Verify (a person's run): in a session started in one repo's folder on the owner's Mac, `gh api
  repos/AutomataFramework/<repo>` runs with no prompt; `gh api repos/AutomataFramework/<repo>/… -X DELETE`,
  `-X "DELETE"` and `-X delete` each prompt (answered no); and the hooks still refuse a `gh api …/pulls/$N/merge` call
  with an unquoted variable. Done by the owner's Mac session after merge, or recorded as not run.

## Plan

| # | Unit | Waits on | Files | Output | Check |
|---|---|---|---|---|---|
| 1 | Test first | plan audit PASS | `.claude/hooks/permissions.test.ts` (Framework) | failing test | `bun test ./.claude/hooks/permissions.test.ts` fails on `main` |
| 2 | Rules | 1 | `.claude/settings.json` (Framework) | the block | AC1-AC3 pass |
| 3 | Copy to Examples and Site | 2 | the same two files | byte-identical copies | AC1-AC4 in each repo, CI green |
| 4 | Copy to Editors | 2, and Editors under three open pull requests (four open now: #8-#11) | the same two files | copy | same |
| 5 | Review | 3 (Editors joins its recheck) | none | one review covering all PRs | PASS |
| 6 | Merge | 5, CI green | none | merged | read back from GitHub |
| 7 | Cloud setup script | 6 | the environment's setup script (`update_environment`, owner's approval prompt) | lists in the user-level settings | AC5 |

One pull request per repo (a repo cannot hold another's change); one reviewer covers all four, as with the hooks
fail-closed fix. Editors' PR opens when Editors is back under three open pull requests; the reviewer checks it is
byte-identical to the reviewed files.

Not in scope: the Mac edit itself, upstreaming to the kit (this is a project setting, not a kit hook fix), and the
pre-existing gap that any session posting as `mcthaydt` can write its own PASS line (audit 1, finding 10: a hook
change, queued separately).
