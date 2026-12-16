936ced7 PASS

- Task: review of Framework #222 (a kind named "constructor" is just a name; queue rows 9-rn and 9-cn), lane 2.
- Last commit examined: 936ced7 (branch `claude/project-thread-pcxny0`), read 2026-12-16 01:11 to 01:21 UTC.
- Next step: the builder cherry-picks this file; nothing else is owed by this review.
- Open decisions: none.

Reviewer: Fable 5.2, medium. `REVIEW.md` and the feature map were read from `main`. 0 Important, 1 Nit, 1 Pre-existing.

## What was judged

The diff of `origin/main...936ced7`: 4 files, 31 lines added, 3 removed.

- `packages/core/src/features/content/load.ts` `checkFile`: the kind is looked up with `Object.hasOwn`.
- `packages/core/src/features/content/kinds.ts` `readKinds`: "listed twice" and "a kind the framework already has" ask
  `Object.hasOwn`.
- `packages/core/tests/features/content/kinds.test.ts`: one new case.
- `docs/superpowers/queue.md`: rows 9-rn and 9-cn.

## Acceptance criteria

1. A file of the kind `constructor`, not listed as a kind, loads unchecked: PASS. The case's first expect; red without
   the `load.ts` change (below).
2. A game kind named `constructor`, listed once, is not "listed twice" nor "a kind the framework already has", and its
   files are checked (good loads, bad gets `"mode" should be "easy" or "hard", not "medium".`): PASS.
3. The case fails by itself without the fix: PASS, and for each of the three changed lines alone. Run here at 936ced7
   with one line put back at a time (`bun test packages/core/tests/features/content/kinds.test.ts`):
   - `load.ts` back to `kinds[entry.kind]`: 1 fail, `TypeError: undefined is not an object (evaluating
     'kind.check.safeParse')`, the error the body names.
   - `kinds.ts` first check back to `kind in kinds`: 1 fail, `The kind "constructor" is listed twice.`
   - `kinds.ts` second check back to `kind in framework`: 1 fail, `"constructor" is a kind the framework already has.`
   The checkout was put back after each (`git status` clean).
4. Queue rows 9-rn and 9-cn hold N2 to N8 and critic A's N3 and N4: PASS. Read against
   `audits/2026-12-16-step-9-content-files-1-implementation-audit.md` (N2 to N6 at lines 146 to 159, N7 and N8 at lines
   33 and 36) and `audits/2026-12-15-step-9-card-and-tip-critic-a.md` (N3 line 85, N4 line 88). Each row has its lane
   and its wait.

## Reaches

Graphify (index at 292c656): `readKinds` has one caller, `loadGame`. `checkFile` has two, `readEntry` (so `loadGame`
and `loadEpisode`) and `replaceContent`, all in `load.ts`. The body lists them ("`loadGame`, the episode read and the
live change"). No caller is left out. Tests Graphify links to `load.ts`: core `content/kinds.test.ts`,
`content/live.test.ts`, `content/load.test.ts`, `context/apart.test.ts`, shell `live/live.test.ts` and
`play/session.test.ts`; all are in `pnpm test`, which ran.

## Is the fix whole

Kind names and ids are held to `/^[a-z][a-z0-9-]*$/` by `manifest.ts` (line 3), in `automata.json` and in each file's
first lines. Of the names every object has, only `constructor` fits that pattern: the others have a capital letter or an underscore (`toString`, `hasOwnProperty` and
`__proto__` were probed here with a scratch test and refused with `"kind" is not written the right way.`).
So `constructor` is the one name that could go wrong, and the three lookups by kind name are the three the diff changes.

## What ran

At 936ced7, this container:

- `pnpm test` (`bun test --isolate`): 1210 pass, 0 fail, 166 files. The body's count holds.
- `bun test packages/core/tests/features/content packages/tools/tests/features/check/kinds.test.ts`: 64 pass, 0 fail.
- The three take-a-guard-out runs above.

CI at 936ced7, every job ended, all green (run 49690416221 unless said): `plan`, `rules`, `lint`, `typecheck`,
`build`, `budgets`, `test`, `browser 1 of 10` to `browser 10 of 10`, `browser-all`, `gate`, `commit-authors` (also run
49690416245), `private-names` (also run 49690416245), `preview` (run 49690416205). None was red, so no log needed
reading.

Standing rules: one commit, authored and committed by McThayDT, with a `Checked:` line and no attribution trailer. The
body ends with "Requested by **McThayDT**" and carries the play link. Line budget: core/content 750 of 800 (`budgets`
green). No picture, screen, word or journey changes, so the feature map is untouched and `verify` has nothing to drive;
the body says so.

## Edge cases

The change is three lookups in a function with no wait, no network and nothing drawn; it cannot behave differently by
case. Each line names what ran. The browser evidence is CI's ten browser jobs at 936ced7 (run 49690416221), all green;
I did not read which journeys the sized run gave each job, and ran no browser here.

- Leaving mid-request: not reached by the change (no wait in `checkFile`; `readKinds`'s one wait is untouched). The CI
  browser jobs, green. PASS.
- Slow or failed network: not reached by the change. A read that fails is `readEntry`'s and `readKinds`'s `catch`,
  untouched; their cases in `content/load.test.ts` and `content/kinds.test.ts` ran in `pnpm test` (1210 pass). PASS.
- The smallest phone: nothing drawn changes. The CI browser jobs, green. PASS.
- WebKit: this container has none. The loaded game runs through `checkFile` in every journey that starts a game; the
  CI browser jobs, green. PASS.

## Findings

UNIT: `packages/core/tests/features/content/kinds.test.ts` line 152. TAG: Nit. REQUIREMENT: KISS. REASON:
`const load = loadWithThing` renames a helper used only in this case. EVIDENCE: the line. EXPECTED: the helper is
called by its own name, or is named `load` where it is made. FIX: drop the alias; this file only, when it is next
touched.

UNIT: `packages/core/src/features/content/load.ts` line 277, `content()`. TAG: Pre-existing. REQUIREMENT: the same
own-names rule this pull request applies to kinds. REASON: `id in loaded.files` is true for the id `constructor` even
when no such file is loaded, so `content('constructor')` would hand back the object's maker where it should throw
"No content file ... is loaded" (or "belongs to episode ... not loaded yet"). EVIDENCE: the line, read not run; an id
may be `constructor` under the `manifest.ts` pattern. Once the file is loaded the answer is right, so only the
not-loaded case is wrong. EXPECTED: `Object.hasOwn(loaded.files, id)`. FIX: that one word and one case in
`content/load.test.ts`; it fits row 9-rn. Not in this pull request's criteria, so it does not block.
