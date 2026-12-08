# Plan audit 2 (recheck): CI runs only what a change touches

- Task: recheck of plan audit 1's findings on `docs/superpowers/specs/2026-12-08-sized-ci-runs-design.md`, Framework #146.
- Commit examined: 8b21656 (fix diff ed5109f..8b21656: the design file and audit 1's cherry-pick only).
- Next step: none for this auditor; the plan goes on to unit 1.
- Open decisions: the owner's card on the `this-repo` skill lines (the plan works either way).

Auditor: Opus 5.5, medium, the same session as audit 1.

## Verdict

8b21656 PASS

## Findings, one by one

- **I1 fixed.** Decision 1 gives the `browser` checkout `fetch-depth: 2` and says why; AC11 names it as the one
  checkout change; AC12 has the builder read pull request 3's run, whose `why` must name `tests/ci-caches.test.ts`
  (rule 3) and no error; unit 6 pins `fetch-depth: 2`.
- **I2 fixed.** The written row is now "tools also reaches 2d, shell and create-automata", each resting on a named
  file (`built-game.ts` via the shell's `buildGame`, `tools.ts` `templateGame`, `newcomer.spec.ts` line 18). Rule 5
  spells out who reaches whom; art is reached only by art, which matches AC1.
- **I3 fixed.** The skill lines go in only on the owner's yes on the planner's card, and pull request 2 changes
  `ci.yml` alone otherwise (header, unit 4, the closing notes).
- **I4 withdrawn.** My finding was wrong: `commit-authors.yml` at 5e18964 has its own `private-names` job (lines 35 to
  50) that runs `check-private-names.ts` with the title and body on every `edited` event. I had read only its first
  job. Decision 8 now says exactly what goes, and AC5 reads that check on the head.
- **I5 fixed.** An empty piece writes its manifest and `{"suites":[]}` as `piece-N.json` without calling Playwright;
  piece 1's list uses the same `--test-list`; AC4 adds one empty piece (passes), six in mode "none" (passes) and six
  in mode "some" (fails).
- **N1 to N4 fixed** in the wording, decisions 9, 5 and 6 (the 500 KB guard on the times file is a good addition).

## Nits

- N5. The private-names read on `edited` (`commit-authors.yml`) is not part of the required `gate`, while `ci`'s read
  at marking ready was. AC5 reading it on the lane 3 pull request covers this work; whether `main` should require it
  is a separate question, not this plan's.
- N6. The new "## Audit" section sits above the "- Budget" bullet, which now reads as part of it; move the bullet back
  under the plan's closing notes when the file is next touched.
