# GitHub allow rules in the four repos

Lane 3 (`.claude/`). Owner's word: decision card 2026-12-01 16:53 UTC (`owner-rules.md`): "Add permission allow
rules for merges and GitHub commands (`gh pr merge`, `gh api`, `gh secret set`, `gh variable set`, `gh repo edit`) in
all four repos and on the owner's Mac. Purchases, card entry and sign-ins stay with the owner."
Plan written by the builder thread (Opus 5.5, medium): the coordinator put plan and build in one thread. The plan audit
and the review are fresh threads.

## Outcome

Sessions in Framework, Examples, Editors and Site stop asking before `gh pr merge`, `gh api` calls on this org's repos,
`gh secret set`, `gh variable set` and `gh repo edit`. The rule hooks still judge every one of those calls first, so a
merge without its review, a squash, or a `gh api` call the hooks cannot read is still refused.

The owner's Mac (`~/.claude/settings.json`) is the owner's own edit (memory, card 16:53 UTC); this spec gives the
block to paste there, and changes nothing on the Mac.

## How Claude Code reads these rules (docs, code.claude.com/docs/en/permissions)

- `Bash(x *)` and `Bash(x:*)` are the same trailing wildcard; `*` may also sit mid-pattern. Treat matching as
  case-sensitive (the docs do not say otherwise for Bash).
- Shell lists (`&&`, `;`, `|`, newlines) are split: every part must be allowed, so `gh api … && rm -rf x` still asks.
- Order is deny, then ask, then allow; the first match decides.
- A `PreToolUse` hook runs before the permission check, and "a call that a PreToolUse hook blocked stays blocked".
  An allow rule only removes the prompt. Every hook refusal stands, including the fail-closed rule that
  refuses a `gh api` call with a shell variable outside double quotes (Framework #32): the allow rule does not change
  that, and the refusal's advice (write it out, or a variable in double quotes) still applies.
- `.claude/settings.json` is read only from the session's primary working directory, with no parent fallback.

## Rules (the same block in all four repos)

```json
"permissions": {
  "allow": [
    "Bash(gh pr merge *)",
    "Bash(gh api repos/AutomataFramework/*)",
    "Bash(gh api repos/automataframework/*)",
    "Bash(gh api * repos/AutomataFramework/*)",
    "Bash(gh api * repos/automataframework/*)",
    "Bash(gh secret set *)",
    "Bash(gh variable set *)",
    "Bash(gh repo edit *)"
  ],
  "ask": [
    "Bash(gh api *-X DELETE*)",
    "Bash(gh api *-XDELETE*)",
    "Bash(gh api *--method DELETE*)",
    "Bash(gh api *--method=DELETE*)",
    "Bash(gh repo edit *--visibility*)"
  ]
}
```

- **`gh api` narrowed to the org.** Both spellings of the org, since GitHub paths ignore case and sessions write both.
  The `*` form covers flags before the path (`gh api -X PUT repos/AutomataFramework/…`). Not allowed, so they still
  ask: `gh api graphql` (GraphQL is refused in the cloud anyway, and merges there go through `gh pr merge`), `user/…`,
  `orgs/…` and other owners' repos.
- **Ask, not allow, for what is hard to undo.** A `gh api` DELETE on this org (it can delete a repo, a branch rule or a
  secret) and `gh repo edit --visibility` (Editors going public or private is an owner call, 16:47 UTC) still ask.
  Ask, not deny, so the owner can still say yes. Known gap: a lower-case `-X delete` matches no ask rule (matching is
  case-sensitive) and falls to the allow rule; the token's own scopes back it up, and the review may ask to list it.
- **Unchanged.** Everything else in `settings.json` (env, hooks) stays byte for byte. Purchases, card entry and sign-ins
  are not `gh` commands and get no rule.

Pattern: least privilege with an explicit deny-list for the dangerous verbs (allow-list plus guard), and one source of
truth: the block is identical in all four repos and a test pins it.

## How threads are scoped

Project allow rules (and the repo hooks) load only when a session starts in that repo's folder. A cloud thread with
one repo attached starts there, so it gets them. A thread with several repos starts in the parent folder and loads
none of them: it may still be asked, and it runs on the user-level hook launcher instead (`rules.mjs --install-user`).
So: the coordinator starts a writer thread with only the repo it writes to whenever the work is one repo; work that
spans repos (like this one) is the exception, and its session `cd`s into each repo before running `gh` there. The
coordinator's note on this is a one-line change to the thread prompt, not a rules file change.

## On the owner's Mac (owner's own edit)

The same `allow` and `ask` lists, merged into `permissions` in `~/.claude/settings.json`, cover sessions started
outside a repo folder. The thread's final message gives the owner this block; nothing is written to the Mac.

## Acceptance criteria

- AC1. `.claude/settings.json` in each of the four repos holds exactly the `allow` and `ask` lists above, in that
  order. Test: `.claude/hooks/permissions.test.ts` (new, identical in all four repos), written first and seen failing
  on `main`.
- AC2. No allow rule is broader than the list: the test fails on any allow entry that matches `gh api` without the
  org path, any bare `Bash(gh *)` / `Bash(gh:*)` / `Bash(*)`, and on any entry in `deny` that is missing from this
  spec (there is none).
- AC3. Every other key in `settings.json` is unchanged: `git diff main -- .claude/settings.json` adds only the
  `permissions` key; the existing hook tests (`bun test ./.claude/hooks/`) and `node .claude/hooks/rules.mjs --check`
  pass unchanged in each repo.
- AC4. The four `settings.json` files are byte-identical after the change, as they are today (sha256 measured on
  each head and written in the pull request body).
- AC5. Verify (a person's run): in a session started in one repo's folder on the owner's Mac, `gh api
  repos/AutomataFramework/<repo>` runs with no prompt, `gh api -X DELETE repos/AutomataFramework/<repo>/…` prompts
  (answered no), and the hooks still refuse `gh api -X PUT "repos/AutomataFramework/<repo>/pulls/$N/merge"`-style
  calls written with an unquoted variable. Done by the owner's Mac session after merge, or recorded as not run.

## Plan

| # | Unit | Waits on | Files | Output | Check |
|---|---|---|---|---|---|
| 1 | Test first | spec audit PASS | `.claude/hooks/permissions.test.ts` (Framework) | failing test | `bun test ./.claude/hooks/permissions.test.ts` fails on `main` |
| 2 | Rules | 1 | `.claude/settings.json` (Framework) | the block | AC1-AC3 pass |
| 3 | Copy to Examples and Site | 2 | the same two files | byte-identical copies | AC1-AC4 in each repo, CI green |
| 4 | Copy to Editors | 2, and Editors under its 3-PR limit (Editors #9, #11 merge) | the same two files | copy | same |
| 5 | Review | 3 (Editors joins its recheck) | none | one review covering all PRs | PASS |
| 6 | Merge | 5, CI green | none | merged | read back from GitHub |

One pull request per repo (a repo cannot hold another's change); one reviewer covers all four, as with the hooks
fail-closed fix. Editors' PR opens when Editors is back under three open pull requests; the reviewer checks it is
byte-identical to the reviewed files.

Not in scope: the Mac edit, upstreaming to the kit (this is a project setting, not a kit hook fix), and the
coordinator's thread prompt change (reported to the coordinator).
