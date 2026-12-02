# Full stack integration leftovers, L-1: implementation audit 1

- Current task: lane 2 review of #120 at db7bc5f against plan #119 (criteria L1-1 to L1-7). Done.
- Last commit: db7bc5f (the head examined; this file is the only thing added after it).
- Next step: none for the reviewer. The builder adds the preview link to the body and queues the nits.
- Open decisions: none.

**db7bc5f PASS** (0 important, 5 nits). Reviewer: Fable 5.2, medium. 2026-12-02T20:29Z.

## What was read

`REVIEW.md` and the feature map from `main` (2b3b1aa); the plan
(`docs/superpowers/specs/2026-12-02-full-integration-leftovers-design.md`, L-1 and its criteria); the body of #120;
the whole diff `2b3b1aa...db7bc5f` (11 files, +294 −40). Graphify is at 44dce83 and does not know these symbols, so
callers came from text search.

## What ran, at db7bc5f

- `pnpm install --frozen-lockfile`, `pnpm test`: 588 pass, 0 fail (Bun 1.4.4, in this container).
- `pnpm build`: all six packages built.
- CI at db7bc5f, read at 20:29Z: lint, typecheck, test, build, budgets, rules, plan, private-names, preview and
  browser 1, 2, 3, 4 and 6 of 6 passed; browser 5 of 6 was still running. `commit-authors` failed twice at 20:24Z
  (the runs before the body was complete) and passed twice after (20:25Z). Lint and typecheck were not rerun here;
  CI's result at the same commit is used.
- The new tests fail by themselves: with `forgetInBun(...)` and `hookNode()` switched off in a scratch copy of
  `fresh-import.ts`, both new `plays.test.ts` tests and the Node test in `fresh-import.test.ts` failed (x stayed 20;
  the loop stayed). The file was put back; nothing but this audit is changed.
- The built `automata` (`packages/tools/dist/bin.js`) on Node 22.23.5, on a fresh copy of the starter outside the
  repo with the packages linked from this build. Not run on Node 24, which this container does not have; CI's test
  job runs the Node test on 24.21.0 and passed.

| Step | Result |
| --- | --- |
| Untouched, `check` | `All good. The game is ready to play.` |
| A second `set('move'` on its own line (24) | `src/game.ts, line 24: Two sets in the "update" group are called "move". Give one of them another name. Give one of the two sets called "move" another name in src/game.ts.` |
| `after: 'jump'` | `src/game.ts, line 23: The set "reach" ... there is no set called "jump" in that group. Make a set called "jump" in the "update" group, or take "jump" out of the "before" or "after" of "reach", in src/game.ts.` |
| A set after itself | the loop sentence, with the old fix |
| `"above": "notAWord"` on the menu | `public/screens/menu.json, line 23: It names the word "notAWord", ...`, exit 1 |
| `automata mcp`, `play_game` twice, `./start.ts` 20 then 33 | x 20, then x 33 |
| `automata mcp`, `check_game` twice, a loop in `./order.ts` then fixed | the loop sentence, then `All good.` |
| Standard output of that one `automata mcp` | 5 lines, 5 parse as JSON; standard error 0 bytes |

- The preview (`https://pr-120-automata-framework-preview.ruken-beta.workers.dev`, built from db7bc5f), looked at
  apart in time at 1280 by 720: the starter shows its first notice over the two squares at 3.5 s; the test game shows
  "Loading" at 0.5 s and 3.5 s and "Pick your language" at 9 s and 12 s. No page or console errors on either. This
  change touches no screen, so nothing was measured from the pixels.

## Criteria

| | Verdict | Evidence |
| --- | --- | --- |
| L1-1 | met | `tools/tests/features/check/systems.test.ts`: line 9 for the second `set('move'`, line 6 for two on one line, the rename fix; the built run above names line 24 |
| L1-2 | met | same file; the built run names "jump" and "reach" |
| L1-3 | met | `plays.test.ts`, both tests, on Bun; the built run on Node |
| L1-4 | met | `tests/lib/fresh-import.test.ts`: `freshAddress` unit tests, and a Node run where a package's object is the same across two reads |
| L1-5 | met | `check.test.ts`, line 5 of the menu file |
| L1-6 | met, by hand and one level down | see the second deviation below |
| L1-7 | met | the new `orderProblemDetails` test; the diff edits none of the four older `orderProblems` tests |

## The two deviations and the note

1. **Bun route through the module cache, not `Bun.plugin`.** Accepted. The plan asked for a Bun route in the same
   file that says which runtime it covers; this does that, and the tests that use it fail without it. It stays
   inside the plan's "if Bun keeps the old `./start.ts`" branch.
2. **L1-6 in CI at the `importFresh` level; the built bin by hand.** Accepted. The criterion's risk is a Node
   warning from `registerHooks` reaching standard output. CI's Node test (24.21.0) asserts that the only line on
   standard output is the caller's own; my run of the built `automata mcp` gave 5 of 5 JSON lines and an empty
   standard error. A test of the built bin is nit N5, not a gap against the criterion as written.
3. **The fix printed twice.** A nit, N1. It follows the plan to the letter (core's sentences unedited, the plan's
   exact fix), so it does not block.

## Reaches

Checked by text search: `orderProblems` is called by core `systems.ts:171` (`ordered`) and was called by tools
`check/systems.ts`, which now calls `orderProblemDetails`; `importFresh` by tools `check/systems.ts:66` and
`commands/play.ts:33`, both with `<game>/src/game.ts`, which is what `dirname(dirname(file))` assumes; `wordFields`
only inside `check/words.ts`. The body lists all of these. No journey on the feature map changes.

## Findings

None is Important.

- **N1.** UNIT: `tools/src/features/check/systems.ts` `fixFor`, with core's sentences. TAG: Nit. REQUIREMENT: the
  drunk-grandma test. REASON: the same-name and loop problems say their fix twice. EVIDENCE: row 2 of the table
  above. EXPECTED: one fix sentence. FIX: either core's sentences lose their last short sentence (their four tests
  change, named in the body) or `fixFor` gives only the file for those kinds; `check/systems.ts`, core `systems.ts`
  and their tests only. A queue row.
- **N2.** UNIT: `check/systems.ts` `lineOfSet` and `fixFor`. TAG: Nit. REQUIREMENT: the plan's verify step (read
  each sentence). REASON: a set made in a file `src/game.ts` imports is named at `src/game.ts, line 1`, and the fix
  says "in src/game.ts". EVIDENCE: `check_game` with the loop in `./order.ts` (the row above, and the body's own
  step 6). The line fallback is older than this change; the imported-file case is new with P6. EXPECTED: the file
  and line where the set is made, or no line. FIX: look for `set('<name>'` in the game's other `src/` files before
  falling back; `check/systems.ts` and its test only. A queue row.
- **N3.** UNIT: core `systems.ts` `orderProblemDetails`. TAG: Nit. REQUIREMENT: the plan, P5 ("1 for a missing or
  loop problem"). REASON: a missing problem carries the real `nth` of its set, not always 1. It is the better
  reading (the second "move" that names a missing set is named at its own line), but the body does not say it.
  FIX: one line in the body; no code.
- **N4.** UNIT: `tools/src/lib/fresh-import.ts`. TAG: Nit. REQUIREMENT: the plan, P6 ("inside the game's folder and
  outside `node_modules`"). REASON: `freshAddress` takes any relative import from a file read fresh; it does not
  look at the folder. A relative import cannot reach a package by name, so core and Koota stay one copy (the Node
  test shows it); only a game that imports `../node_modules/...` by path would get a second copy. On Bun,
  `forgetInBun` drops every cached file under the game's folder, which would include the tools' own files if the
  game's folder were the folder the tools run from. FIX: the two folder checks in `freshAddress`, with a unit test;
  `fresh-import.ts` and its test only. When that file is next touched.
- **N5.** UNIT: the pull request body, and the tests of the built bin. TAG: Nit. REQUIREMENT: owner rule (a playable
  preview link in the body); "a check is a test that fails by itself". REASON: the preview link is in the bot's
  comment but not in the body, and L1-6 on the built bin is a hand run. FIX: add the link to the body now (no
  commit); a test that runs the built `automata mcp` belongs where `dist/` is built (the `build` job), as a queue
  row.
