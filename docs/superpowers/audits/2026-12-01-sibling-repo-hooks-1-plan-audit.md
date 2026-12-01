112002a FAIL: 8 important

- Current task: lane 3 plan audit, sibling-repo hooks and the `env` prefix (spec and plan at 112002a)
- Last commit: 112002a (spec), branch head a84d3d4 (live state)
- Next step: the plan session answers findings 1-8; this auditor rechecks only what changed
- Open decisions: none

# Plan audit 1: rule hooks judge a command that names a sibling repo

Examined: `docs/superpowers/specs/2026-12-01-sibling-repo-hooks-design.md` at `112002a` (branch
`claude/project-thread-pew34u`), against `main` at `8cfdc72`: `.claude/hooks/rules.mjs`, `launch.mjs`, `rules.json`,
`.claude/settings.json`, `REVIEW.md`, `owner-rules.md`, the #32 (hooks fail closed) audits and the #38 (allow rules)
audits. Auditor: Opus 5.5, medium. Graphify (Framework, index `1899fb5`; `.claude/` unchanged from there to `8cfdc72`):
`judge` calls `bashChecks`, `mcpChecks`, `context`; `rules.mjs` has no importer but `rules.test.ts`. The spec's
`## Reaches` matches.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the spec
and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

## What holds

- The lane (3, `.claude/`) and the owner's word (16:53 UTC card; #38 left the two ask entries "until the hook gate for
  that route lands") are right. Unit 6 waits for both this and the allow-rules PRs, as it must.
- Chain of Responsibility fits: each repo's own `rules.json`, git and CLAUDE.md judge its own pull requests, which fixes
  today's "judged here with this repo's reviewers and git" for `-R` (where `covers()` and the `liveState` check run
  against the wrong git).
- Fail-closed on a hook that crashes, is killed or times out matches #32 (`launch.mjs:61-67`).
- Green CI really is GitHub's job: read at 18:50 UTC, all four repos have an active `main` ruleset with
  `pull_request`, `required_status_checks` (`gate`), `merge_queue`, `non_fast_forward` and `deletion` (bypass actors read
  as 0; that field may be hidden without admin, and #38's audit read the same at 18:35).
- The hook files are byte-identical in all four repos on `main` today (rules.mjs `0636973…`, launch.mjs `8e3f20e…`), so
  AC10's sha256 check starts from a clean base.
- Upstream is reachable: `mcthaydt/claude-md-kit` and `mcthaydt/McThayDT-Website` are both listed with push access
  for `add_repo`.

## Findings

**1. Important. UNIT: the handoff marker (`KIT_RULES_HANDOFF`), AC7, AC8.** REQUIREMENT: the brief's "no bypass via
env"; CLAUDE.md "Hooks" (a refusal is never routed around). REASON: an environment variable that turns every handoff off
is a quiet switch for the whole sibling gate. Hook processes take their environment from Claude Code, which takes `env`
from `~/.claude/settings.json` and the untracked `.claude/settings.local.json`; a session can write either with the
Write tool, which no rule hook judges (`judge` reads Bash and GitHub tools only, `rules.mjs:470-471`), and nothing shows
in a diff. AC7 pins that the variable alone makes the hook exit 0 on a no-PASS sibling merge. EVIDENCE: spec "Run it"
and AC7; `rules.mjs:470-471`. EXPECTED: the marker cannot come from settings. FIX: pass it as an argument
(`rules.mjs --handoff`), from `judge()`'s child spawn and from the launcher; ignore the environment variable. AC7 tests
the argument; add a test that `KIT_RULES_HANDOFF=1` in the environment alone still refuses AC1's no-PASS merge. Files:
the spec; later `rules.mjs`, `launch.mjs`, `rules.test.ts`.

**2. Important. UNIT: the launcher run from the parent folder (AC5, AC8).** REQUIREMENT: the spec's own "a gated call
whose owner cannot be found is refused". REASON: from the parent folder the launcher marks every repo it runs as a
handoff run, and a handoff run "hands off nothing", so the not-found rule (which lives in the handoff step) never fires
there. A gated call on a same-owner repo that has no checkout below the cwd is then judged by no hook at all.
EVIDENCE: spec "Launcher" paragraph and "Not found"; AC5 only runs from inside the test repo. EXPECTED: a gated
same-owner call is refused whenever no run judges it. FIX: in a handoff run, skip a target only when it is one of the
repos the launcher itself runs (pass that list, or let the launcher apply the not-found rule); otherwise apply "Not
found". Add to AC8: from the parent folder, `gh api repos/o/missing/pulls/1/merge -X PUT -f merge_method=merge` is
refused naming `o/missing`. Files: the spec; later `launch.mjs`, `rules.mjs`, `rules.test.ts`.

**3. Important. UNIT: the time budget.** REQUIREMENT: fail closed; #32's implementation audit: "a hook that ... would run
into the 30 s outer limit, which lets the call through". REASON: the spec gives handoffs "a 20 s limit" without saying
from when, and lets `KIT_RULES_TIMEOUT_MS` set it. The repo's own checks run first and can take seconds (`gateChecks`
does `gh pr view`/REST pages and `git fetch`, `rules.mjs:283-287`); 20 s more after that, or any larger value in the
environment, can pass the 30 s that `.claude/settings.json:17` gives the hook, and a timed-out PreToolUse hook lets the
call through. It also calls 20 s "the launcher's variable", but the launcher's default is 25 s (`launch.mjs:58`).
EXPECTED: every handoff ends well inside 30 s from the hook's start, whatever the environment says. FIX: deadline =
hook start + min(`KIT_RULES_TIMEOUT_MS` or 20 000, 20 000); state that handoffs run only on PreToolUse (PostToolUse and
Stop have 15 s); fix the "launcher's variable" wording. Add to AC6: with `KIT_RULES_TIMEOUT_MS=999999` the clamp holds
(test the deadline as a pure function so the test stays fast). Files: the spec; later `rules.mjs`, `rules.test.ts`.

**4. Important. UNIT: the design table, `gh pr merge|ready <URL>` and hookless folders.** REQUIREMENT: the Outcome ("a
command ... that acts on a sibling repo ... is judged by that repo's own hooks"). REASON: two forms are missing. (a) A
pull request URL names its repo without `-R`: today from a folder outside any repo it is skipped (`rules.mjs:333`),
and from inside a repo it is judged with this repo's rules. (b) A `{dir}` target with no hooks "goes through as today",
but a folder with no hooks whose `origin` is a same-owner repo (a fresh `git init` plus `remote add`, a sparse clone)
lets `gh pr merge 7 --merge` through. EVIDENCE: measured at `8cfdc72`, real hook, PreToolUse fed, cwd `/tmp`:
`gh pr merge https://github.com/AutomataFramework/AutomataFrameworkSite/pull/1 --merge` exits 0, while the `-R` form
exits 2. EXPECTED: both are handed to the named repo's hooks, and refused when none is found. FIX: take the slug from a
URL argument (`slugOf` already reads it) as `{ slug, gated }`; for `gh` (not `api`) in a folder with no hooks, use the
folder's `origin` slug as `{ slug, gated }`. Add both to AC2 and AC5. Files: the spec; later `rules.mjs`,
`rules.test.ts`.

**5. Important. UNIT: the `env` and wrapper loop (AC9).** REQUIREMENT: the queue item "`env VAR=x gh …` ... skip the
command parser" and the brief's "no bypass via env". REASON: the option list is GNU's; the owner's Mac runs BSD `env`
(`env [-0iv] [-L|-U user[/class]] [-P altpath] [-S string] [-u name]`), where `-P`, `-L` and `-U` take a value, so the
value would be read as the command. `-S` is checked only when the string's first word is `gh` or `git`, so
`env -S 'X=1 git push -f origin x'` passes. `sudo` is stripped but its options (`-u user`, `-E`, `--`) are not.
EVIDENCE: measured at `8cfdc72`: `env -P /usr/bin git push -f origin x` exits 0 (plain `git push -f origin x` exits 2);
the spec's list does not name `-P`. EXPECTED: every listed wrapper form reaches the `git`/`gh` checks, and a form the
loop cannot read is refused. FIX: add `-P`, `-L`, `-U` (with values) and `sudo`'s options; read an `-S` string with
`parseShell` and judge its words like the rest of the command; an unknown option of `env` or `sudo` followed by a `gh`
or `git` word is refused (`prFlow`, unreadable). Add those cases to AC9. Files: the spec; later `rules.mjs`,
`rules.test.ts`.

**6. Important. UNIT: `mcpChecks` "is this my repo".** REQUIREMENT: the spec's "slugs compare case-insensitively" and
AC4. REASON: the check is a substring test, `origin.includes(owner/repo)` (`rules.mjs:438`).
`automataframework/automataframeworksite` contains `automataframework/automataframework`, so from Site (or Examples,
Editors) a GitHub tool call on Framework counts as "this repo": it is judged with Site's rules and git and never handed
off. The spec does not say the substring test goes, and AC4 only tests `o/s` from `o/r`. EVIDENCE: `rules.mjs:438`;
Site's origin is `https://github.com/automataframework/automataframeworksite`. EXPECTED: exact slug equality. FIX:
compare `slugOf(ctx.root)` to `owner/repo`, lowercased, and add an AC4 case with a sibling whose slug starts with this
repo's (`o/r` and `o/rs`). Files: the spec; later `rules.mjs`, `rules.test.ts`.

**7. Important. UNIT: "Find it" for `{ slug }`.** REQUIREMENT: fail closed. REASON: "the folder next to this repo ...
whose origin slug matches" is singular, but two can match (a second clone, an old checkout, a worktree), and the spec
does not say which runs. One that is behind `main` runs old rules, maybe older than #32. EXPECTED: a defined, safe
choice. FIX: run every match and refuse if any refuses (or refuse when more than one matches); add a test with two
matching folders, one refusing. Files: the spec; later `rules.mjs`, `rules.test.ts`.

**8. Important. UNIT: plan unit 8 (upstream).** REQUIREMENT: the owner's rule that hook fixes also go upstream to
`mcthaydt/claude-md-kit` and the kit pages in `mcthaydt/McThayDT-Website` (project memory); the coordinator's brief asks
for the upstream copies to be complete. REASON: the unit names no files, no base and no check. The kit has never
received #32's fail-closed fix: it was left as a patch only
(`/mnt/project-files/hooks-fail-closed/kit-hooks-fail-closed.patch`, "outside this project's GitHub access"), so a
copy of this change onto kit v8 either drags #32 in unannounced or does not apply. The Website unit does not say which
pages change or what they show (source, or a description of the hooks). EXPECTED: a unit a builder can finish and a
reviewer can check. FIX: name the kit's hooks folder files (`rules.mjs`, `launch.mjs`, `rules.test.ts`), the base (kit
`v8`, `38d7c37`) and whether #32's patch goes first as its own PR; name the Website page paths after reading them; the
check is the kit's own tests and CI plus the sha256 of the three files matching Framework's; the PR bodies follow each
repo's own template. Files: the spec only.

## Notes (not blocking)

- Nit: a sibling's observe notes "stay in its own observe file", which only a PostToolUse in that sibling empties;
  from another repo's session they may never be shown. Say so, or pass them up with the exit-0 answer.
- Nit: AC11 "fed (not run)" is good; also name the commit of each repo the walk ran at.
- Pre-existing (queue it): `timeout 60 git push -f origin x` exits 0 at `8cfdc72` (measured); `timeout`, `xargs`,
  `stdbuf` and shells inside a command are not read. The spec puts shells out of scope; `timeout` is the same class as
  `nice` and costs one line.
- Pre-existing: the gate still trusts any "<sha> PASS" from `mcthaydt`, which any session posting as that login can
  write (queue item from the allow-rules plan audit, finding 10). This plan's "no merge without PASS" is only as strong
  as that item.
- Pre-existing: the owner's "hook fixes also go upstream" instruction is in project memory but not in
  `docs/superpowers/owner-rules.md`, which every session loads; the spec cites "owner, memory".

## Verdict

`112002a FAIL: 8 important`. The design is the right one; the findings are gaps in the spec's text and acceptance
criteria, each bounded to the spec. Recheck reads only the changed lines.
