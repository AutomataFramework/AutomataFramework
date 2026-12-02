Current task: review of pull request #102 ("Build skill: names are full words, and say 2D or 3D"), round 1.
Last commit: 29ffbf1 (the head the verdict names), 2026-12-02 13:47 UTC.
Next step: none for the reviewer unless the builder asks for a recheck; the builder carries this file and queues the merge.
Open decisions: none.

# Build skill naming rule: plan and implementation audit, round 1

Pull request #102, head `29ffbf1`, against `main` at `07dc58e`. Reviewer: a fresh session, Fable 5.2, medium. Lane 3
agreed (a shared skill under `.claude/`). The plan is the one line, written in the body, so this one audit covers the
plan and the change.

Read from `main`: `REVIEW.md`, `docs/superpowers/owner-rules.md`, `tests/dimension-names.test.ts`,
`scripts/lint-full-words.ts`, `.oxlintrc.json`. Read from the pull request: the body, the acceptance criteria,
`## Reaches` and the whole diff `origin/main...29ffbf1` (one file, one added line, one commit).

**Verdict: `29ffbf1 PASS`.** No Important finding. Three nits and three notes for the coordinator below.

## The line

> Names are full words, never one letter: `Game<GameState>`, not `Game<G>` (owner, 2026-12-02 04:55 UTC). A name for
> something with a 2D and a 3D form ends in `2D` or `3D`: `shape2D`, `drawSprite2D`, `position2D`; only a name with no
> dimension (`screenSize`) stays bare (owner, 2026-12-02 13:06 UTC). The lint rule `full-words` and
> `tests/dimension-names.test.ts` check them.

## Against the owner's rules and the checks

| Asked | At 29ffbf1 | Result |
| --- | --- | --- |
| Full words (owner-rules, 04:55 UTC: "type parameters (and names generally) are full words, not one letter (`Game<GameState>`, not `Game<G>`)") | Same rule, same example, same time | PASS |
| 2D and 3D (owner-rules, 13:06 UTC: "ends in `2D` or `3D` ... (`shape2D`, `drawSprite2D`, `position2D`); only a name with no dimension (`screenSize`, `frameStats`) stays bare") | Same suffix, same three examples, same exception, same time. "has, or will have" is shortened to "with": N2 | PASS, N2 |
| The checks named exist | `tests/dimension-names.test.ts` is on `main` (from #99). The lint plugin `full-words` is on `main` (`scripts/lint-full-words.ts`, turned on in `.oxlintrc.json` as `full-words/type-parameter-names`) | PASS, N1 |
| Nothing the owner did not say | The line adds no rule of its own: no new convention, no new exception | PASS |

## The acceptance criteria

| | Checked how | Result |
| --- | --- | --- |
| 1. The skill states both rules, with the owner's dates and the checks | Read at `29ffbf1`, line 22, under "How code is written" | PASS |
| 2. The skill stays under its limit | `bun test ./.claude/hooks/rules-length.test.ts` here at `29ffbf1`: 10 pass, 0 fail. Counted with the test's own sum: 94 rows of 100 (90 before), so 6 rows are left | PASS |
| 3. Only `.claude/skills/build/SKILL.md` is touched | `git diff origin/main...29ffbf1 --stat`: one file, one insertion | PASS |

## Style and place

The line sits under "How code is written", next to "Comments say why", which is where a builder looks for how to name
a thing. It reads like its neighbours: plain words, one bullet, code in backticks, the owner's date in brackets as
`CLAUDE.md` does. It changes no product code and no test, as `build` asks of a rules pull request ("A change does not
quietly edit its own check").

## Reaches

No exported symbol changes, so Graphify has no caller to list; `## Reaches` says so and is right. The file is read by
every builder session in this repo.

CI at `29ffbf1`, read at 13:47 UTC: `lint`, `typecheck`, `build`, `budgets`, `rules`, `plan`, `preview`,
`commit-authors` and `private-names` ended in success; `test` and the six browser pieces were still running. The
verdict is on the review; the merge still waits for green.

## Findings

### N1 (Nit): "check them" says more than the two checks do

- UNIT: `.claude/skills/build/SKILL.md` line 22, last sentence.
- REQUIREMENT: "Report honestly"; criterion 1 (the checks that enforce them).
- REASON: the line says the lint rule and the test check both rules. The lint rule (`full-words/type-parameter-names`)
  only refuses a type parameter of one letter; a one-letter variable or an abbreviation passes. The test only reads the
  names each package exports from `src/index.ts`; a local name, a trait's saved name or a set's name passes (N3 of the
  #99 audit). A builder could read "check them" as "the checks will catch me".
- EVIDENCE: `scripts/lint-full-words.ts` lines 16 to 28 (`if (name.length !== 1) return`, on `TSTypeParameter` and
  `TSMappedType` only); `tests/dimension-names.test.ts` `exportsOf`.
- EXPECTED: the sentence says what is checked, such as "The lint rule `full-words` checks type parameters and
  `tests/dimension-names.test.ts` checks the names a package gives; the rest is on the builder and the reviewer."
- FIX: that sentence only, when the file is next touched. It fits in the 6 rows left.

### N2 (Nit): "or will have" is gone

- UNIT: the same line, second sentence.
- REASON: owner-rules and the test's own comment say "has, or will have, a 2D and a 3D form". The skill says "with a 2D
  and a 3D form". 3D is not built until step 15, so read word for word, little has a 3D form today. The examples
  (`shape2D`, `position2D`) make the meaning plain, which is why this is a nit.
- EXPECTED: "something that has, or will have, a 2D and a 3D form".
- FIX: those words only, with N1.

### N3 (Nit): no live-state file

- UNIT: `docs/superpowers/live/`.
- REASON: `CLAUDE.md` asks a writing session for the four-line file. The one commit has none. For one line it changes
  nothing; said once, as in the #99 audit.

## Notes for the coordinator

1. **The owner's word.** `CLAUDE.md` asks for the owner's yes on each rules change. The owner did not name the build
   skill; the pull request leans on the 04:55 and 13:06 UTC instructions themselves, and on the owner-rules header ("A
   rule that changes how work runs also goes into the owner's own rule-change pull request that turn"). The line adds
   nothing beyond those two instructions, so I take them as the owner's word for it. Say in the owner's report that the
   build skill changed.
2. **The other repos.** Before this line the build skill was the same file in all four repos (compared with Examples'
   copy: one line apart, this one). The rule holds in Examples too, where game code is written, but its builders will
   not read it in their build skill, and the two checks the line names live only in Framework. If the rule should be
   read there, that is a rule pull request in Examples with its own wording for its own checks.
3. **A shared file now names this repo's files.** `tests/dimension-names.test.ts` and the `full-words` lint rule are
   Framework's own. If a later kit update replaces the shared skills, this line goes with it; whoever runs that update
   carries the line over.

## Housekeeping

- The commit is authored and committed by McThayDT, with a `Checked:` line and no credit line.
- The body starts with the attribution lines and its last line is "Requested by **McThayDT**"; `commit-authors` is green
  at `29ffbf1`.
- `CLAUDE.md`, `REVIEW.md`, the hooks, `tests/` and product code are untouched.
- The reviewer changed nothing but this file.
