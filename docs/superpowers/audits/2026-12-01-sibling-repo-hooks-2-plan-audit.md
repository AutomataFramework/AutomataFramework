1650e41 PASS

- Current task: lane 3 plan audit recheck, sibling-repo hooks (spec at 1650e41, branch head f927205)
- Last commit: 1650e41 (spec), f927205 (live state)
- Next step: none for this auditor; the builder goes on to unit 1 (tests first) once the spec PR merges
- Open decisions: none

# Plan audit 2: rule hooks judge a command that names a sibling repo

Recheck of audit 1 (`112002a FAIL: 8 important`). I read only `git diff 112002a 1650e41` of
`docs/superpowers/specs/2026-12-01-sibling-repo-hooks-design.md`, against `rules.mjs` and `launch.mjs` on `main`
(`8cfdc72`). Auditor: Opus 5.5, medium.

## Findings from audit 1

1. **Handoff marker.** Fixed. It is now an argument (`--judged <dir>…`), never an environment variable, passed by
   `judge()` and by the launcher. AC7 checks that `KIT_RULES_HANDOFF=1` set alone changes nothing.
2. **Parent folder.** Fixed. "Not found" also applies in a `--judged` run, and AC8 adds the `o/missing` merge run from
   the parent folder. I traced the launcher case: the repos it runs are the children of the cwd that have hooks and
   `.git`. "Find it" looks for the children of the repo's parent that have hooks and `.git`. These are the same set,
   so a found folder is always on the list. The new "found but not on the list is refused" rule only adds safety.
3. **Time budget.** Fixed. The deadline is `start + min(env || 20000, 20000)`, applies only on PreToolUse, and is
   tested as a pure function with `999999` and `abc`. `abc` needs an explicit check for a value that isn't a number
   (`Number('abc')` is `NaN` and `Math.min` would pass `NaN` through), and AC6 catches it if missed. `0` gives an
   immediate time-out, which refuses the call, so it fails closed.
4. **URL and hookless folders.** Fixed. The table resolves `-R`, then `GH_REPO`, then a pull request URL, then
   `origin`. A hookless folder whose `origin` is a sibling becomes `{ slug, gated }`. AC2 and AC5 cover both forms.
   `git push` from a hookless folder is now named out of scope, with the reason: GitHub's `main` ruleset refuses that
   push, and I read the ruleset as active on all four repos at 18:50 UTC.
5. **Wrappers and `env`.** Fixed. The BSD `-P`/`-L`/`-U` options are handled, `-S` strings are parsed with
   `parseShell`, `sudo`'s options are listed, and `timeout` is added. An unknown option followed by a `gh` or `git`
   word is refused. AC9 holds each case I measured, including `env -P /usr/bin git push -f origin x` and
   `timeout 60 git push -f origin x`. `time` is not on the unknown-option list. This leaves no hole: bash and zsh read
   `time` as a keyword that takes only `-p`, so `time -o f git …` runs `-o` as the command and fails.
6. **Exact slugs.** Fixed. Every slug comparison is exact equality, lowercased, and the spec names `rules.mjs:438` as
   the line it replaces. AC4 adds the case where one slug starts with the other (`o/r` and `o/rs`), in both directions.
7. **Several matches.** Fixed. Every matching folder runs, and any refusal stands. AC7 adds the two-folder case.
8. **Upstream.** Fixed. Unit 8a (Website) and unit 8b (kit) name their files, bases, build step and checks, plus the
   sha256 match with Framework.

   My audit 1 claim that the kit "never received #32's fail-closed fix" was **wrong**, and I withdraw it. Measured at
   18:54 UTC from the public kit's `main`: `hooks/rules.mjs` and `apps/.claude/hooks/rules.mjs` both read sha256
   `063697390baa…`, the same as Framework `main`. The Website repo is private and outside this session's access, so its
   base `a04640b` and the kit-build test's count of 47 are the builder's figures, not checked here.

## New in the diff

Nothing Important. One Nit: the `## Reaches` paragraph now has a line longer than 120 columns. It is a spec, not a
rules file, so no length test applies.

## Verdict

`1650e41 PASS`
