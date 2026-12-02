Current task: review of pull request #94 (FI-2), round 2: the recheck of round 1's fixes, and the live preview.
Last commit: 9b9a080 (the head examined), 2026-12-02T09:59Z.
Next step: the builder fixes I3; this reviewer rechecks only that fix and walks the live `/starter/` link.
Open decisions: none.

# FI-2 implementation audit, round 2

Pull request #94, head `9b9a080`, against `main` at `efa7d9d`. Reviewer: Fable 5.2, medium (the same reviewer as
round 1). Read: only what changed since `68c37e4` (the merge `7eba90d` and the fix `9b9a080`), the check runs on the
new head, and the live preview.

**Verdict: `9b9a080 FAIL: 1 important`.** Round 1's two findings are fixed. The live walk found one new one: the
starter's play link, which this pull request adds, is a 404.

## Round 1's findings

| Finding | Result | Evidence |
| --- | --- | --- |
| I1. The branch conflicted with `main`; no CI, no preview | fixed for the conflict and CI; the starter link is I3 | `7eba90d` merges `main` and differs from `68c37e4` only in `docs/superpowers/queue.md` (one line). All 20 check runs on `9b9a080` ended in success (`gate`, `browser 1` to `6 of 6`, `test`, `typecheck`, `lint`, `build`, `budgets`, `preview` and the rest). Which browser piece ran the tablet newcomer journey was not read from the logs. |
| I2. `dx`, `dy` and `arg` | fixed | `9b9a080` renames them to `towardX`, `towardY` and `argument`, and nothing else in `rules.ts` and `bin.ts`. Here: `pnpm lint`, `pnpm typecheck` and `bun test packages/create-automata packages/tools/tests/features/commands` (45 pass) at `9b9a080`. |
| N2. The README's HUD line | fixed | the README now says to put `"reached": "Reached"` in `messages/en.json`. |
| N1, N3, P1 | open, not blocking | as in round 1. |

## Finding

### I3. The live starter link is a 404: the preview job builds the starter into a folder it then deletes

- UNIT: `scripts/preview.ts` (`buildStarter`, `build`), `tests/scripts/preview.test.ts`.
- TAG: Important.
- REQUIREMENT: criterion 5 ("the preview comment links `/starter/`, and `buildStarter` builds the starter"); the
  body's first line, "Play the 2D game the starter makes"; the owner's standing rule that every pull request carries a
  playable preview link.
- REASON: the workflow runs `node scripts/preview.ts build preview/dist`, a relative folder. `build` passes
  `join(to, 'starter')`, still relative, to `buildGame`, which builds from the temporary copy of the template under
  `node_modules/.cache/automata-preview/starter-*`. The relative folder is taken from there, so the built game lands
  inside the temporary copy, and `rmSync(game)` then deletes it. The job still prints "Built … the starter's game into
  preview/dist/starter".
- EVIDENCE:
  - `https://pr-94-automata-framework-preview.ruken-beta.workers.dev/starter/` answers 404, as do `/starter/index.html`
    and `/starter/automata.json`, on the alias and on the version's own link (`713ad1a4-…`). The root answers 200 and
    plays the test game.
  - Preview run 46855384402 at `9b9a080`: "Read 50 files from the assets directory". A local build has 47 files for
    the test game and 26 for the starter.
  - Reproduced at `9b9a080`: from the repo's root, `node scripts/preview.ts build preview/dist` prints the same line and
    leaves `preview/dist` with `assets`, `content`, `sounds`, `automata.json` and `index.html`, and no `starter` folder.
  - `preview.test.ts` passes because it hands `buildStarter` an absolute temporary path. Round 1's local walk passed
    for the same reason: it was built into an absolute folder.
- EXPECTED: the workflow's own line leaves `preview/dist/starter/index.html`, and the live `/starter/` link plays.
- FIX: make the folder absolute before it is used (`resolve(to)` in `build` or in `buildStarter`). Test first: a test
  that calls `buildStarter` with a relative folder and finds `index.html` in it, which fails at `9b9a080`. Only
  `scripts/preview.ts` and `tests/scripts/preview.test.ts` may change. After the push, open the live link.

## The live walk

- The test game at the root of the live link (built from `9b9a080`) loads. It is untouched by this pull request and
  was not walked again.
- The starter could not be walked live (I3). Round 1's walk of the same code, built into an absolute folder, stands
  for how the game plays; the live walk on the three sizes, a few seconds apart, is owed at the recheck.

## For the recheck

Send the fix commit. The recheck reads the fix diff, runs the workflow's own build line, reads the check runs, and
walks the live `/starter/` link on the small phone, the tablet and the computer.
