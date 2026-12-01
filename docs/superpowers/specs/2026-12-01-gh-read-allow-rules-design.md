# More GitHub allow rules: quoted endpoints, search and reads

Lane 3 (`.claude/`, `owner-rules.md`). Owner's word: "yes", 2026-12-01 20:16 UTC, to the proposal from the "Close
sibling-repo hook gap" thread: add `Bash(gh api "repos/AutomataFramework/*)`, `Bash(gh api search/*)` and
`Bash(gh api -X GET *)` to the allow rules in all four repos, keep the ask rules overriding, check that `-X GET` cannot
carry a write (narrow it if it can, and say so), and add one guidance line on how to write commands.
Spec and plan by the builder thread (Opus 5.5, medium). Plan audit (Opus 5.5, medium) and review (Fable 5.2, medium)
are fresh threads. Revised after plan audit 1 (FAIL, 2 important: full-URL and `=@` guards; AC6 drives the real
matcher).

## Outcome

Three more kinds of `gh api` call stop asking: an org endpoint written in double quotes, a search, and a read written
with `-X GET` first. A write dressed up as one of them still asks. The hooks still judge every call first; an allow
rule only removes the prompt. Sessions get one line on how to write commands so they match.

## Can `-X GET` carry a write? Yes, so it is narrowed

Measured with `gh` 2.89.0 and `--verbose` on a harmless route (`zen`):

- `gh api -X GET zen -X PUT` is sent as `PUT`: the last `-X` wins.
- `gh api -X GET zen -iXPUT` is sent as `PUT`: `-i` is a boolean, so `X` can ride in the same group.
- `--method PUT` / `--method=PUT` do the same; `--hostname` or a full URL endpoint (`https://host/...`) sends the call
  to another host; `graphql` takes a mutation. GitHub ignores `X-HTTP-Method-Override` (audit 1, measured: a GET with
  it set to DELETE returned the README), so that guard is a belt only.
- Fields go to the query string under GET, not a body, but `-F key=@file` reads a local file into it, which with a
  full URL leaves GitHub. `--input` already asks.

So `Bash(gh api -X GET *)` is allowed only with these thirteen asks beside it (ask beats allow, so each forces a prompt):

```
"Bash(gh api -X GET *-X*)",          second -X, any spelling with a dash
"Bash(gh api -X GET *iX*)",          -iX, -iiX: X inside a short-flag group
"Bash(gh api -X GET *--method*)",
"Bash(gh api -X GET *verride*)",     X-HTTP-Method-Override (ignored by GitHub; a belt)
"Bash(gh api -X GET *VERRIDE*)",
"Bash(gh api -X GET *--hostname*)",
"Bash(gh api -X GET *://*)",         a full URL endpoint: another host
"Bash(gh api -X GET *=@*)",          -F key=@file: a local file's contents
"Bash(gh api -X GET *graphql*)",
"Bash(gh api -X GET *-\"*)",         -"X"PUT: a flag split by quotes
"Bash(gh api -X GET *-'*)",
"Bash(gh api -X GET *\\*)",          -\XPUT
"Bash(gh api -X GET *$*)"            -$'X' and other expansions
```

They are scoped to the `-X GET` rule, so the endpoint-first org calls that are allowed today keep working with no new
prompt. A rare honest read that trips one (a jq query with `$`) asks once, which is the cost.

The other two rules carry no write risk beyond today: the quoted org rule allows exactly what the unquoted one does, and
`search/` has no write routes. The existing asks (deletes, default branch, rulesets, protection, visibility,
transfer, releases, tags, force, `..`, `--input`, `--admin`) apply to all three.

**Found on the way, reported not fixed:** the rule hooks read `-iXPUT` as no method (their short-flag pattern only
matches a value flag first in its group), so `gh api -X GET …/pulls/N/merge -iXPUT -f merge_method=squash` passes the
merge gate today, through the existing org allow rule. Reported to the coordinator as its own hook item.

## Rules

`allow` gains, after the existing six entries:

```
"Bash(gh api \"repos/AutomataFramework/*)",
"Bash(gh api \"repos/automataframework/*)",
"Bash(gh api search/*)",
"Bash(gh api -X GET *)"
```

Both org spellings, as the unquoted rules have. `ask` gains the thirteen entries above, after the existing ones. Nothing
else in `settings.json` changes. The block stays byte-identical in the four repos.

## Guidance line

One dated line in each repo's `docs/superpowers/owner-rules.md` (the coordinator's file; the implementer writes it for
it and says so in the commit): one command per Bash call (no `;`, `&&` or loops), `gh api` with the endpoint first and
flags after, endpoint unquoted, a read with fields written `gh api -X GET <endpoint> -f …` (fields alone make it a
POST), merges through `gh pr merge N --merge --auto`. Not in `CLAUDE.md` (rules-length limit,
and the owner-rules file is what every session loads for owner instructions).

## Cloud threads

No environment change: the setup script already merges the repos' `allow` and `ask` lists into the user settings at
session start, appending what is missing. Note: it never removes, so a container whose user settings were written
before 20:12 UTC still holds the two retired merge asks; harmless (they only ask), reported, not changed here.

## Acceptance criteria

- AC1. Each repo's `.claude/settings.json` holds the old lists plus the new entries above, in that order. Test:
  `.claude/hooks/permissions.test.ts` (identical in all four repos), updated first and seen failing on `main`.
- AC2. A behaviour test in the same file runs a small matcher of the rules (deny, then ask, then allow; `*` is any
  text) over named commands: allowed with no prompt: `gh api "repos/AutomataFramework/AutomataFramework/pulls"`,
  `gh api search/issues?q=repo:x`, `gh api -X GET search/issues -f q=repo:x`, `gh api -X GET user/repos`,
  `gh api -X GET orgs/x/repos -f per_page=100`, `gh api repos/AutomataFramework/x/pulls -X POST -f title=t`.
  Asks: each sneak above (`-X GET zen -X PUT`, `-iXPUT`, `-iX PUT`, `--method=PUT`,
  `-H X-HTTP-Method-Override:PUT`, `-H X-HTTP-METHOD-OVERRIDE:PUT`, `--hostname evil.example`,
  `-X GET https://example.com/`, `-X GET zen -F a=@f`, `-X GET graphql`, `-"X"PUT`, `-\XPUT`, `-$'X'PUT`), a quoted
  org call with `-X DELETE`, `gh api search/../user`, and a flags-first call on another verb
  (`gh api -X POST user/repos`). This matcher is a model, kept as the fast unit test; AC6 drives the real one.
- AC3. No allow rule broader than listed: no bare `Bash(gh api *)`, `Bash(gh *)`, `Bash(*)`; every `gh api` allow is
  one of the named eight; `deny` is empty.
- AC4. The four `settings.json` files are byte-identical (sha256 measured on each head, in the PR body); all existing
  hook tests and `node .claude/hooks/rules.mjs --check` pass in each repo.
- AC5. `owner-rules.md` in each repo carries the guidance line.
- AC6. Verify with the real matcher (audit 1, I2): `claude -p --settings .claude/settings.json --setting-sources
  project --permission-mode default` on Haiku 5.5, with a stub `gh` on `PATH` that only logs its arguments, over the
  AC2 commands. The commands in `permission_denials` equal AC2's asks and the stub log equals AC2's allows; output in
  the PR body. Run once on the Framework head (the four files are byte-identical), about half a cent a run, inside the
  fresh-agent check budget (owner, 15:46 UTC). After merge, a fresh cloud thread's `~/.claude/settings.json` holds the
  new entries (read back).

## Plan

| # | Unit | Waits on | Files | Output | Check |
|---|---|---|---|---|---|
| 1 | Test first | plan audit PASS | `.claude/hooks/permissions.test.ts` (Framework) | failing test | `bun test ./.claude/hooks/permissions.test.ts` fails on `main` |
| 2 | Rules and line | 1 | `.claude/settings.json`, `docs/superpowers/owner-rules.md` (Framework) | the block | AC1-AC5 |
| 3 | Copy to Examples, Editors, Site | 2 | the same three files | byte-identical copies | AC1-AC5 in each, CI green |
| 4 | Review | 3 | none | one review over the four PRs | PASS |
| 5 | Merge | 4, CI green | none | merged, read back | `gh pr merge N --merge --auto` |
| 6 | Upstream | 5 | `mcthaydt/claude-md-kit`, kit pages on `mcthaydt/McThayDT-Website` | same rules and test | PRs open |

Pattern: allow-list plus guard, with the guard as close as possible to the rule it bounds, and one source of truth
pinned by a test in each repo.

Not in scope: the hook fix for grouped short flags (own item), the Mac's user settings (owner's own edit), pruning the
retired asks from cloud user settings.
