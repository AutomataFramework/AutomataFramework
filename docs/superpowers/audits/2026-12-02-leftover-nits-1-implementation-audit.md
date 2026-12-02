# Implementation audit 1 of #125, the full stack integration leftover nits: a8c4dee FAIL: 1 important

- Current task: the one review of draft #125 (lane 2) at a8c4dee, against its criteria N-1 to N-6.
- Last commit: a8c4dee (the pull request's head). This file is the only thing this session commits.
- Next step: the builder fixes I1 and messages this reviewer, which rechecks only the fix.
- Open decisions: none.

**a8c4dee FAIL: 1 important** (4 nits). Reviewer: Fable 5.2, medium, a fresh session that built none of this.
2026-12-02T22:01Z.

## What was read

`REVIEW.md` and the feature map from `main` (3be47b2); the body of #125; audits `full-integration-leftovers-l1-1`
(N1, N2, N4, N5) and `full-integration-leftovers-l3-1` (N1); the whole diff `ff0ef4c...dbb45bf` (9 files, +281 -53).
The head moved to a8c4dee during the review: a merge of `main` (#124). `git diff --stat dbb45bf a8c4dee` shows
`docs/superpowers/queue.md` only, so every code result below, taken at dbb45bf, holds at a8c4dee. Graphify is at
44dce83 and does not know these symbols, so callers came from text search.

## What ran

- At dbb45bf here (Bun 1.4.4, Node 22.23.5): `pnpm install --frozen-lockfile`, `pnpm build` (six packages),
  `pnpm test` (598 pass, 0 fail), `pnpm lint` (clean, 401 files formatted), `pnpm typecheck` (0 errors).
- Not run here: the newcomer journey. This container's Chromium does not match the repo's Playwright (1.65.1), so
  N-5 and N-6 rest on reading the test and on CI. The built `automata check` was not run by hand either; the two
  command-line tests and the `src/order.ts` test cover its sentences on Bun.
- CI at a8c4dee, read at 22:01Z: `lint`, `typecheck`, `budgets`, `plan`, `private-names` and `commit-authors` passed;
  `test`, `build`, `rules`, `preview` and browser 1 to 6 of 6 were still running. The builder reads them before a
  merge.
- The preview was not walked: the change touches no screen (text search of the diff: no file under `packages/shell`
  or the template).
- The experiment behind I1, below.

## Criteria

| | Verdict | Evidence |
| --- | --- | --- |
| N-1 one fix, at the end, naming the file | met | `check/systems.test.ts`, the two new command-line tests: "another name" once, "Take out" once, and the self-loop sentence ends "in src/game.ts." |
| N-2 a loop in `src/order.ts` is named there | met | the new test: `src/order.ts`, line 4, fix "in src/order.ts" |
| N-3 `orderProblems` and the thrower unchanged | met | `message` is `whatIsWrong` then `fix`, letter for letter the old sentences; the diff edits none of the four older sentence tests |
| N-4 folder checks; the Node test still passes | **not met where the game's folder is reached through a link** | the unit tests pass, but see I1: the Node test fails |
| N-5 the built `automata mcp` on Node, every line JSON | met by reading; CI still running | `talkToMcp` starts `node <game>/node_modules/@automataframework/tools/dist/bin.js mcp`, waits for ids 1 to 4, and `JSON.parse` of every printed line throws on a stray one |
| N-6 the fresh starter's menu line before Spanish | met by reading; CI still running | the journey builds, serves and reads `howToPlay.en` in `.automata-shell` before it writes `es.json` |

## Reaches

Text search at a8c4dee agrees with the body: `OrderProblem` and `orderProblemDetails` are used outside core only by
tools `check/systems.ts`; `systemProblems` by `commands/check.ts:80`; `importFresh` by `check/systems.ts:88` and
`commands/play.ts:33`; `freshAddress` and `forgetsOnBun` only by `fresh-import.ts` and its test. No caller is left
out. The newcomer row on the feature map still names its test.

## Findings

- **I1.** UNIT: `packages/tools/src/lib/fresh-import.ts`, `importFresh` and `ownFile`. TAG: Important. REQUIREMENT:
  N-4 ("the Node test of one package copy across reads still passes"), and L1-3 of #120 (a changed file the game
  imports is read fresh). REASON: `gameFolder` is the path as given, but Node's resolver gives each file's real path.
  When the game's folder is reached through a link, no file is "inside the folder", so nothing the game imports is
  read fresh. A Mac's temporary folder is such a link (`/var` to `/private/var`), so the Node test fails on the
  owner's Mac; a game kept under a linked folder gets stale files from a long-lived `automata mcp` only if its
  working folder is given through the link (`process.cwd()` is the real path, so that is rare). EVIDENCE: with
  `TMPDIR` set to a link to an empty folder, at dbb45bf:
  `bun test packages/tools/tests/lib/fresh-import.test.ts` fails "on Node: a changed file that the game imports is
  read fresh..." with `second: 20` where 33 is expected (30 pass, 1 fail with the two check and play test files). The
  same run with both files at ff0ef4c (before this change): 3 pass, 0 fail. Not run on a Mac. EXPECTED: the same
  result through a link as without one. FIX: `importFresh` takes the folder's real path
  (`realpathSync(dirname(dirname(file)))`) before it is compared; tried here in a scratch edit, and the same run gave
  31 pass, 0 fail (the edit was put back). With it, one test that reads a game through a linked folder, so it fails
  by itself on Linux. `fresh-import.ts` and its test only.
- **N1.** UNIT: `check/systems.ts`, `codeFiles` and `placeOfSet`. TAG: Nit. REASON: every code file under `src/` is
  searched, imported by `src/game.ts` or not, in name order. A `set('move'` in a file the game does not import (an
  old copy, a test) can be named instead of the real one, and when the two sets of one name sit in two files, "the
  second" is the second by file name, not by the group's order. The doc comment says "a file it imports". EXPECTED:
  the comment says "any code file under `src/`", or only imported files are searched. FIX: when the file is next
  touched; `check/systems.ts` and its test.
- **N2.** UNIT: `check/systems.ts`, `codeFiles`. TAG: Nit. REASON: a folder under `src/` whose name ends in `.ts`
  makes `readFileSync` throw, and the whole check stops. Not seen in any game. FIX: skip what is not a file.
- **N3.** UNIT: `fresh-import.ts`, `gameFolder`. TAG: Nit. REASON: one shared variable holds the folder of the last
  read, and the hook reads it when an import resolves. Every caller passes the one working folder, so nothing breaks
  today; two games read in one process would share it. FIX: none now; say so in the comment when next touched.
- **N4.** UNIT: `newcomer.spec.ts`, the comment on the mcp step. TAG: Nit. REASON: "the second read goes through the
  loader hook" reads as if the first does not; both do, and the second is the one that would be stale without it.
  FIX: the comment, when next touched.

## Standing rules

- Drunk grandma: each sentence now gives one fix, at the end, with the file. Full words in the new names
  (`whatIsWrong`, `placeOfSet`, `forgetsOnBun`). No private game name.
- Both commits and the merge are by McThayDT; the body ends "Requested by **McThayDT**" before the proxy's footer.
- The live-state file `docs/superpowers/live/claude-project-thread-irx9uw.md` is still in the diff; it goes before
  the merge.
- The changed tests are named in the body with why, and each change is the nit itself or the new argument.

## Verdict

a8c4dee FAIL: 1 important.
