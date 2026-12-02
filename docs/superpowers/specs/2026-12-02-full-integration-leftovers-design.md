# Full stack integration: the six leftover rows

A doc (lane 1): the plan for the builds below. Revision 2, written by a plan session on Fable 5.2, medium, in the
thread "Rewrite leftovers plan on Fable" (2026-12-02 18:09 UTC), on `main` 83752e5. Revision 1 (1f5d0df) was written
on Opus 5.5 in the thread "Finish full stack integration", against the owner's rule that plans are written on Fable;
plan audit 1 (46f626d) failed it with 5 important findings. What revision 2 changes is listed at the end. The owner
(2026-12-02 17:56 UTC): finish full stack integration before anything else; (17:58 UTC) hold its code until the other
open threads resolve, docs only until then.

## Why

The roadmap's "Full stack integration" group has 15 rows: 7 merged (Pre-2, FI-1a, FI-1a-n, FI-1b, FI-in, FI-2, FI-3),
2 dropped or noted (FI-1c, FI-2-r) and 6 waiting. The 6 are review leftovers, not new features. This plan covers all
6, so the group reads 13 of 15 done and 2 dropped when they merge.

## Pull requests, in order

| PR | Rows | Lane | Touches | Waits on |
|---|---|---|---|---|
| L-1 | FI-1a-p (P5, P6) and FI-2-w | 2 | `packages/core/`, `packages/tools/` | this plan's audit; the owner's go |
| L-2 | Core-v, then FI-3-s on it | 2 | `packages/core/`, the shell's test game | L-1 merged (one at a time) |
| L-3 | FI-2-n and FI-3-c | 2 | the starter, two checks (below), the shell's test game | L-2 merged (D1 is answered) |

L-1 touches core for P5 (one new export; nothing existing changes shape). L-3's two checks are
`tests/no-content.test.ts` and the newcomer journey, each changed on purpose and named under FI-2-n. The owner's go
is the go for code (17:58 UTC hold).

All three are `automata check`, saves or starter fixes; none adds a dependency, a screen or a format. Each opens as a
draft with a playable preview link, gets one review (Fable 5.2, medium), and merges on a pass and green CI. Builder:
Opus 5.5, medium. L-2 and L-3 touch the shell's test game, so they start after SP-1 (#115) has merged.

## The owner's decision (answered)

- D1 (blocks L-3's FI-2-n only). The goal line on the starter's menu is a word, and a game's words live in
  `messages/en.json`. `tests/no-content.test.ts` (criterion 13: no words files in the packages) names exactly
  `packages/create-automata/template/messages/en.json` as a file it must catch. So the line cannot ship without that
  check changing, and a change does not quietly edit its own check. Recommended: let the starter ship this one
  English words file, named in the test's allowed list; every other words file in the packages is still caught. The
  other choice: the starter ships no words, FI-2-n closes as "the goal stays in the README", and L-3 is FI-3-c alone.
  Asked as a card; the plan below is written for the recommended answer.
- D1 answered (owner, card, 2026-12-02 18:11 UTC): "Yes, allow that one file". The starter ships its one English
  words file; nothing in L-3 waits on the owner now.

## L-1. `automata check` and `automata play` tell the truth

### P5. The right fix for each set problem

- Today: `systemProblems` (tools `check/systems.ts`) gives every sentence from core's `orderProblems` the fix `Change
  the "before" or "after" of those sets`. For two sets with one name that is wrong; the sentence itself already says
  "Give one of them another name". Tools cannot tell the kinds apart: `orderProblems` returns sentences only.
- Change, in core (`packages/core/src/features/game/systems.ts`, exported from `index.ts`): one new export beside
  `orderProblems`, which keeps its name, its `string[]` and its sentences, so no caller and no test of it changes.
  - `orderProblemDetails(group, sets): OrderProblem[]`, with `OrderProblem` = `{ kind: 'same-name' | 'missing' |
    'loop'; set: string; nth: number; other?: string; message: string }`. `set` is the set to look at first (for a
    loop, the first set of the loop as listed); `nth` says which set of that name it is, counted from 1 in the order
    listed (2 for the second "move"; 1 for a missing or loop problem); `other` is the missing set's name.
  - `orderProblems` becomes `orderProblemDetails(group, sets).map((problem) => problem.message)`: the same sentences
    in the same order. `ordered` (the function that throws the joined sentences as a group first runs) still calls
    `orderProblems` and is unchanged.
- Change, in tools (`check/systems.ts`): `systemProblems` calls `orderProblemDetails` and picks the fix by kind:
  - `same-name`: `Give one of the two sets called "move" another name in src/game.ts.`
  - `missing`: `Make a set called "jump" in the "update" group, or take "jump" out of the "before" or "after" of
    "move", in src/game.ts.`
  - `loop`: today's sentence.
- The line: `lineOfSet(lines, name, nth)` gives the `nth` line that has `set('move'`, so the second "move" is named
  at its own line. When the file has fewer such lines than `nth` (two sets written on one line, or a name not written
  as `set('…'`), it falls back as today: the first such line, else where the name is first written, else line 1.
  Tools reads `set` from the detail and no longer picks the name out of the sentence (`firstSetIn` goes).
- Patterns: Strategy (a fix per kind), a tagged union.

### P6. A changed imported file is the one played

- Today: `importFresh` adds `?read=N` to `src/game.ts` only. Node keeps every module it has loaded by address, so
  `./start.ts`, imported by `src/game.ts`, is the copy from the first read for the life of `automata mcp`.
- Change: one module hook (`node:module` `registerHooks`, sync) registered once by `importFresh`. Its `resolve` copies
  the parent's `read=N` onto a relative import that resolves to a file inside the game's folder and outside
  `node_modules`, so each read takes the game's own files fresh and keeps packages (core, Koota) shared.
- The floor: `registerHooks` is in every Node the tools allow (`engines`: `node >=24` in `packages/tools/package.json`),
  where Node still marks it as under development. `automata mcp` speaks to the agent on standard output only, and Node
  prints its warnings on standard error, so a warning, if Node prints one, cannot reach what the agent reads. L1-6
  checks that instead of trusting it.
- The uncertain part: under Bun (the test runner) `importFresh` passes the plain path, since Bun drops the query.
  First step: write the failing test (below) and run it under `bun test` and under the built `automata` on Node. If
  Bun keeps the old `./start.ts`, add Bun's own route (`Bun.plugin` `onResolve` with the same rule) in the same file,
  and say which runtime each covers. If neither route works in Bun, the test runs the built CLI on Node, and the
  body says so.
- Patterns: Proxy (the hook stands in front of the loader), Chain of Responsibility (Node's hook chain).

### FI-2-w. A screen's `above` is a word

- `check/words.ts`: `above` joins `wordFields`, so a screen whose `above` names a word the game never wrote is named,
  as `title` is. The shell already shows it with `$t` (`Screen.svelte`) and lists it in its own words test.

### L-1 criteria

- L1-1. Two sets called "move" in one group, each made on its own line: `automata check` says the same-name fix above
  at the line of the second `set('move'`, and not the "before" or "after" fix. With both on one line it names that
  line (`tools/tests/features/check/systems.test.ts`).
- L1-2. A set that names a missing set gets the missing fix naming both sets (same test file).
- L1-3. In one long-lived process: `src/game.ts` takes its start from `./start.ts`; `play_game` says x 20; `start.ts`
  changes to 33; `play_game` says x 33. The same for `check` (`plays.test.ts`, beside P2's test).
- L1-4. A package `src/game.ts` imports (core) is the same object across two reads: the hook adds no query to it (unit
  test on the resolve rule).
- L1-5. A screen with `"above": "notAWord"` fails `automata check` with the missing-word sentence naming that screen
  file (`check.test.ts`).
- L1-6. With the hook on, the built `automata mcp` on Node answers `check_game` and every line of its standard output
  is a protocol line (parsed as JSON), whatever Node wrote to standard error.
- L1-7. `orderProblemDetails` gives each kind with its `set`, `nth` and `other`, and `orderProblems` gives the same
  sentences as before: its four tests (`core/tests/features/game/systems.test.ts:91-117`) pass unedited.
- Verify: run `automata check` and `automata play` on the starter as a person would, with one of each mistake made by
  hand, and read each sentence (drunk-grandma test).

## L-2. Old saves when a game's things move into the world

### Core-v. A version step can reach the save's entities

- Today: `addVersionStep(gameId, part, from, step)` with `part` `game` or `carry`; `parse` in `saves.ts` moves only
  `state.game` and `carried`. A game that moves data from its store into the world (as FI-3 did) cannot move an old
  save forward.
- Change: a third part, `world`. Its step gets `{ game, entities }` and returns the same shape, so one step can move a
  list out of `game` into entities. `entities` is the list a save holds: one plain record per entity, its trait
  values by trait name, as `snapshot` writes them. A save with no `entities` (every save from before a game had a
  world; the field is optional in the save's schema) gives the step `entities: []`.
- Order: `parse` goes one version at a time, from the save's version to the running one; at each version the `game`
  step runs first, then the `world` step on what it gave. So a `game` step of a later version never runs before a
  `world` step of an earlier one. `carry` steps run as today.
- A save at the running version is untouched: no step runs, and its `entities` is written back as it was, absent
  when absent.
- Not in this plan: a step that refuses a save ("this save is too old"). The row asks for one or the other, and
  FI-3-s needs only the move. A refusal has no user yet, and done truthfully it needs more than core: the shell's
  saves list says "From a newer version of the game" for every save it cannot read, and an import that fails says one
  fixed sentence, so a game's own "too old" words would have nowhere to show. It is a note for the queue, for the
  first game that must refuse.
- Patterns: Chain of Responsibility (steps, as today), Memento (the save).

### FI-3-s. The old test game's save

- The shell's test game raises `version` to 2 and adds one `world` step from 1. The old save's `game` holds
  `bodies: { x, y, jumping }[]` and `stars: [x, y][]` (the test game at `9a45ec5^1`). A star's `[x, y]` is its middle
  and a body's `x, y` its top left corner, the same corners `position2D` means today. The step returns:
  - `entities`: the stars first, then the players, in list order, as `spawn` makes them.
    - each star: `{ star: true, position2D: { x, y }, shape2D: { kind: 'circle', radius: 9, color: '#ffd23f' } }`.
      The `shape2D` is what draws it: without it a star could be caught but never seen.
    - body number `n` (from 0): `{ player: { number: n, jumping }, position2D: { x, y } }`.
  - `game`: what it was without `bodies` and `stars`; `score`, `ticksLeft`, `seconds`, `episode` and `carried` stay.
- The star's colour and size are written once, in one constant that `spawn` and the step both read.
- A save from `main` before #95 then continues where it was, not on the win screen.

### L-2 criteria

- L2-1. A `world` step moves a list from `game` into entities; after a load the world holds them and the store no
  longer has the list (core `version.test.ts`).
- L2-2. A save with no `entities` gives the `world` step `entities: []` (same).
- L2-3. Over two versions with a `game` and a `world` step each, the steps run in the order game 1, world 1, game 2,
  world 2 (same).
- L2-4. A save made by the test game at `9a45ec5^1` (a fixture written by running that game to tick 31 with 0 stars
  caught, not typed by hand; the body names the command), brought into the new test game: it is in play at tick 32,
  not on the win screen; the world holds as many stars as the fixture's `stars`, each with `star`, `position2D` and
  `shape2D`; and a look at the picture finds the star colour `#ffd23f` at a star's middle (shell journey).
- L2-5. A save at the running version loads with the same hash as before this change (core test; C1 still passes).
- Verify: on the preview, open the saves screen and bring in the old save fixture as a file (that runs `importInto`,
  so the step runs and the save is kept at version 2), then Continue: the stars show, and play goes on.

## L-3. The starter says what to do; the test game's cue order is written down

### FI-2-n. The goal on the starter's menu

- The starter ships English only. It gets `messages/en.json` with one word, `howToPlay`: "Walk the white square onto
  the yellow one, three times." `menu.json` gains `{ "type": "text", "words": "howToPlay" }`, under the title, before
  the buttons. `public/automata.json` keeps `"languages": ["en"]`, so a new player is still asked nothing about
  language.
- `tests/no-content.test.ts` changes on purpose (D1): `packages/create-automata/template/messages/en.json` joins its
  allowed list, and in its planted list that file moves from caught to let through, with
  `packages/create-automata/template/messages/es.json` planted in its place as still caught. The test's comment names
  the new exception. Nothing else in the test moves.
- The newcomer journey (`packages/tools/tests/journeys/newcomer.spec.ts`) changes on purpose, at its step 3, because
  the starter now has `messages/` and a word of its own:
  - it no longer makes `messages/` (the folder is there);
  - adding Spanish is still the one line in `automata.json` (`en` becomes `en`, `es`: C8's promise, unchanged);
  - it reads the starter's `messages/en.json` and adds `reachedIt` to it, instead of writing the file over;
  - it writes `messages/es.json` with both `howToPlay` ("Lleva el cuadrado blanco hasta el amarillo, tres veces.")
    and `reachedIt`, since the second language must say every word the first one does.
- The journey then reads the goal line on the menu twice on the one build: a first visit that picks English at the
  language question reads the English line; the stored choice is cleared (a fresh browser context or cleared storage,
  the builder's call); and the walk goes on as today, picking Español, and reads the Spanish line before "Juego nuevo".

### FI-3-c. Two stars on one tick

- The test game's `catchStars` gains one comment: two stars caught on one tick are cued star by star, then player, so
  the cue order can differ from before #95; who catches what and the score do not. Nothing else changes (audit
  `fi-3-1` N2: "nothing to change").

### L-3 criteria

- L3-1. The starter's menu shows the goal line in English, and in the Spanish the newcomer wrote after they add the
  language, on the small phone, tablet and computer profiles (newcomer journey); the iPad walk is run or marked
  "assumed to pass, not tested".
- L3-2. `automata check` passes on a fresh starter as made (one language, `howToPlay` written), and again after the
  journey adds Spanish.
- L3-3. A fresh starter has no `messages/es.json` and lists only `en`, so a new player is asked no language question
  (the journey reads the made game's files before it adds Spanish).
- L3-4. `tests/no-content.test.ts` passes, still catches `template/messages/es.json` and `shell/messages/fr.json`,
  and its diff is the lines named above only.
- L3-5. The line passes the drunk-grandma test: one sentence, no game words a newcomer does not know.

## After L-3

The queue and the roadmap mark the 6 rows merged; full stack integration reads 13 of 15 done, 2 dropped or noted. The
owner then says what comes next.

## Reaches

Graphify's index is at 44dce83 (2026-12-02 02:08 UTC) and does not know `orderProblems`, `importFresh` or the
version parts, so these come from a text search of 83752e5:

- `orderProblems`: core `game/systems.ts` (defined at line 67; `ordered`, line 143, throws its sentences), core
  `index.ts:5` (the public export; `orderProblemDetails` and the `OrderProblem` type join it), tools
  `check/systems.ts`; tests `core/tests/features/game/systems.test.ts`, `tools/tests/features/check/systems.test.ts`.
- `importFresh`: tools `lib/fresh-import.ts`, `check/systems.ts`, `commands/play.ts` (`loadCode`, used by `content`,
  `play`, `record`, `replay`); tests `plays.test.ts`, `play-world.test.ts`, `registry.test.ts`, `starter.test.ts`.
- `wordFields`: tools `check/words.ts`, `commands/check.ts`; tests `check.test.ts`.
- `moveForward`, `addVersionStep`: core `saves/saves.ts` (`parse`), `saves/version.ts`, `index.ts`; the game's
  version reaches saves at shell `start/start.ts:140-161` (`createSaves(…, version)`); the readers of what `parse`
  gives are shell `play/session.ts` (`load`), `start/host.ts` (the saves list) and `saves-screen/files.ts` (bring
  in a file); tests `core/tests/features/saves/version.test.ts`.
- The starter: `create-automata/template/public/screens/menu.json`, its new `messages/en.json`; every reader of the
  template folder (FI-2-r): `create-automata/src/index.ts` (copies the whole folder), the newcomer journey,
  `tests/no-content.test.ts` (changes, D1), `scripts/check-line-budgets.ts`, tools `tests/lib/tools.ts`
  (`templateGame`).
- The test game: `shell/tests/fixtures/test-game/src/game.ts`, which is also every preview link's game.

## What revision 2 changed (plan audit 1, 46f626d)

- I1: this revision is written on Fable 5.2, medium.
- I2: L-1 names `packages/core/`; `orderProblems` keeps its shape and a second export carries the kinds; the thrower
  is `ordered`.
- I3: the same-name problem carries `nth`, and `lineOfSet` finds that line; L1-1 says what happens on one line.
- I4: the starter ships English only and lists only `en`; the journey's changes are named, with why.
- I5: the two records are written out, `shape2D` included; L2-4 checks the stars have it and are drawn.
- N1: the save version's reach is `start.ts:140-161`, not the page's `version.test.ts`.
- N2: a save with no `entities` gives the step `[]` (L2-2).
- N3: `tooOld` is out of the plan, with the reason, so it has nothing left to name.
- N4: the part is called `world`.
- N5: the verify step says how the old save reaches the preview.
- N6: the Node floor and where a warning goes, checked by L1-6.
- Found while checking I4, not in the audit: `tests/no-content.test.ts` forbids the very words file FI-2-n adds. It
  is the open decision D1 and criterion L3-4.
- Found while checking N3: per-version step order (L2-3 now spans two versions).
