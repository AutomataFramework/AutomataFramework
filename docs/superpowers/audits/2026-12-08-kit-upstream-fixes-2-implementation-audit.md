# Kit upstream fixes: implementation audit 2 (recheck of the fixes)

- Current task: recheck of mcthaydt/claude-md-kit pull request #20 after the fixes to audit 1.
- Last commit: examined head 2a9faf3 (2a9faf39ad8d841adb5eccb1f858dd0dcc38f137); fix diff read from 58b3fae.
- Next step: the builder updates the pull request text (N4), then marks it ready.
- Open decisions: none for the owner.

**2a9faf3 PASS**

Reviewed 2026-12-08 16:38 UTC, Fable 5.2, medium. Only the diff 58b3fae..2a9faf3 was read: two commits, eight files,
rule text and version numbers. No hook file changed.

## What ran

| Check | Result |
|---|---|
| `bun test ./tests/` at 2a9faf3 | 33 pass, 0 fail (rows, and hooks are one copy) |
| `bun test ./hooks/` | not run again: no file under `hooks/` or either `.claude/hooks/` changed since 58b3fae (106 passed there) |
| Rows at head | apps `release` 211 of a 211 cap, games `release` 209; every other file as in audit 1 |
| Commit identity | both commits by McThayDT, each with a `Checked:` line |

## The findings of audit 1

| Finding | Fix at 2a9faf3 | Verdict |
|---|---|---|
| F1: `--check` and the blank `verify` skill | "its `<...>` blanks are replaced with words that say so and how a session will know there is a screen; `--check` reports any blanks still left". It now agrees with the rule hooks item and One prompt step 6 | fixed |
| F2: the coordinator switching a hook check | "the coordinator queues the switch as a hooks change (lane 3), which merges on the owner's yes or a standing permission recorded for it". It now agrees with CLAUDE.md (How work goes, Risk) and `staged-path` Writing | fixed |
| N1: "kit-owned file" undefined | "every file the kit writes outside `paste/` (`rules.json` as parsed JSON)". Better; filled templates (`queue.md`, `history.md`, lessons in `REVIEW.md`) still differ by lines that are neither a blank fill nor an owner-rule line | Nit, stays |
| N2: the pulse line in the project instructions | now lists "the recap's last run" in core, apps and games | fixed |
| N3: the One prompt pin | unchanged, as agreed: it moves when v19 is tagged | Nit, stays |

## New in this diff

- Games stays 10 (`versions.json`, `games/.claude/kit-version.json`): the games add-on text did not change, only its
  Base, as at Base 18. The two files agree. Pass.
- The four REST routes sentence is shorter and still names back to draft and the three other routes. Pass.
- CI aim, `release`, Making CI fast: "a small change's pull request gets its result in under 3 minutes", a full run
  "is never cut to fit", and the audit trigger is "whenever small changes miss the aim". The owner's yes is in project
  memory (CI TARGET, 2026-12-08 16:36 UTC). No other kit text names the old 1 minute or 2 minute aim (searched), and
  it agrees with Sized runs and Fast CI. Pass.

## Edge cases

As in audit 1: the four in `build` cannot happen in rule text and a command-line hook. Nothing in this diff changes
code.

## Findings

UNIT: the pull request's text. TAG: Nit (N4).
REASON: the body still says "Games 11", still says the coordinator "switches each after its day or sends one card",
and does not name the CI aim change among its criteria.
EXPECTED: the body matches the head before the pull request is marked ready. It is a body edit; the head stays
2a9faf3.
