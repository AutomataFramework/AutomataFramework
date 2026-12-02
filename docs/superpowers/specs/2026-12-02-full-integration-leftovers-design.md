# Full stack integration: the six leftover rows

A doc (lane 1): the plan for the builds below. Written in the thread "Finish full stack integration" (Opus 5.5,
medium) on `main` 83752e5. The owner (2026-12-02 17:56 UTC): finish full stack integration before anything else;
(17:58 UTC) hold its code until the other open threads resolve, docs only until then.

## Why

The roadmap's "Full stack integration" group has 15 rows: 7 merged (Pre-2, FI-1a, FI-1a-n, FI-1b, FI-in, FI-2, FI-3),
2 dropped or noted (FI-1c, FI-2-r) and 6 waiting. The 6 are review leftovers, not new features. This plan covers all
6, so the group reads 13 of 15 done and 2 dropped when they merge.

## Pull requests, in order

| PR | Rows | Lane | Touches | Waits on |
|---|---|---|---|---|
| L-1 | FI-1a-p (P5, P6) and FI-2-w | 2 | `packages/tools/` | this plan's audit; the owner's go for code |
| L-2 | Core-v, then FI-3-s on it | 2 | `packages/core/`, the shell's test game | L-1 merged (one at a time) |
| L-3 | FI-2-n and FI-3-c | 2 | the starter template, the shell's test game | L-2 merged |

All three are `automata check`, saves or starter fixes; none adds a dependency, a screen or a format. Each opens as a
draft with a playable preview link, gets one review (Fable 5.2, medium), and merges on a pass and green CI. Builder:
Opus 5.5, medium. L-2 and L-3 touch the shell's test game, so they start after SP-1 (#115) has merged.

## L-1. `automata check` and `automata play` tell the truth

### P5. The right fix for each set problem

- Today: `systems.ts` (tools) gives every problem from core's `orderProblems` the fix `Change the "before" or "after"
  of those sets`. For two sets with one name that is wrong; the message itself already says "Give one of them another
  name".
- Change: `orderProblems` returns `{ kind, message }` with `kind` one of `same-name`, `missing`, `loop`
  (`sortSets` keeps throwing the joined messages, unchanged). Tools picks the fix by kind:
  - `same-name`: `Give one of the two sets called "move" another name in src/game.ts.`
  - `missing`: `Make a set called "jump" in the "update" group, or take "jump" out of the "before" or "after" of
    "move", in src/game.ts.`
  - `loop`: today's sentence.
- Patterns: Strategy (a fix per kind), a tagged union.

### P6. A changed imported file is the one played

- Today: `importFresh` adds `?read=N` to `src/game.ts` only. Node keeps every module it has loaded by address, so
  `./start.ts`, imported by `src/game.ts`, is the copy from the first read for the life of `automata mcp`.
- Change: one module hook (`node:module` `registerHooks`, sync, Node 24) registered once by `importFresh`. Its
  `resolve` copies the parent's `read=N` onto a relative import that resolves to a file inside the game's folder and
  outside `node_modules`, so each read takes the game's own files fresh and keeps packages (core, Koota) shared.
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

- L1-1. Two sets called "move" in one group: `automata check` says the same-name fix above, at the line of the second
  `set('move'`, and not the "before" or "after" fix (`tools/tests/features/check/systems.test.ts`).
- L1-2. A set that names a missing set gets the missing fix naming both sets (same test file).
- L1-3. In one long-lived process: `src/game.ts` takes its start from `./start.ts`; `play_game` says x 20; `start.ts`
  changes to 33; `play_game` says x 33. The same for `check` (`plays.test.ts`, beside P2's test).
- L1-4. A package `src/game.ts` imports (core) is the same object across two reads: the hook adds no query to it (unit
  test on the resolve rule).
- L1-5. A screen with `"above": "notAWord"` fails `automata check` with the missing-word sentence naming that screen
  file (`check.test.ts`).
- Verify: run `automata check` and `automata play` on the starter as a person would, with one of each mistake made by
  hand, and read each sentence (drunk-grandma test).

## L-2. Old saves when a game's things move into the world

### Core-v. A version step can reach the save's entities

- Today: `addVersionStep(gameId, part, from, step)` with `part` `game` or `carry`; `parse` in `saves.ts` moves only
  `state.game` and `carried`. A game that moves data from its store into the world (as FI-3 did) can neither move an
  old save forward nor refuse it.
- Change: a third part, `state`. Its step gets `{ game, entities }` and returns the same shape, so one step can move a
  list out of `game` into entities. For a version, the `game` step runs first, then the `state` step.
- A step may refuse instead: core exports `tooOld(words?)`, which a step returns; `parse` then fails with `This save is
  from an older version of the game that it can no longer open.` and the fix `Start a new game.`, or the game's own
  word when it gives one. Like a newer save, it is left out of the list alike for `list`, `read` and `importInto`.
- A save at the running version is untouched (no step runs).
- Patterns: Chain of Responsibility (steps, as today), Memento (the save).

### FI-3-s. The old test game's save

- The shell's test game raises `version` to 2 and adds a `state` step from 1: each old `bodies` entry becomes a player
  entity and each `stars` entry a star entity, with the names its traits use today; `bodies` and `stars` leave the
  store. A save from `main` before #95 then continues where it was, not on the win screen.

### L-2 criteria

- L2-1. A `state` step moves a list from `game` into entities; after a load the world holds them and the store no
  longer has the list (core `version.test.ts`).
- L2-2. A step that returns `tooOld()` fails the load with the plain sentence; the save is left out of `list` (same).
- L2-3. A `game` step and a `state` step for one version both run, `game` first (same).
- L2-4. A save made by `main`'s test game before #95 (a fixture: tick 31, 0 stars caught), continued in the new test
  game, is in play at tick 32 with every star still to catch, not on the win screen (shell journey).
- L2-5. A save at the running version loads with the same hash as before this change (core test; C1 still passes).
- Verify: on the preview, load the old save fixture through Continue and play on.

## L-3. The starter says what to do; the test game's cue order is written down

### FI-2-n. The goal on the starter's menu

- The starter gets `messages/en.json` and `messages/es.json` with one word, `howToPlay`: "Walk the white square onto
  the yellow one, three times." and its Spanish. `menu.json` gains a `text` item with it, under the title, before the
  buttons. `public/automata.json` lists only `en` today; `es` joins it, the one line I4 promises.
- The newcomer journey reads the line on the menu, then in Spanish after a language switch (C8's path).

### FI-3-c. Two stars on one tick

- The test game's `catchStars` gains one comment: two stars caught on one tick are cued star by star, then player, so
  the cue order can differ from before #95; who catches what and the score do not. Nothing else changes (audit
  `fi-3-1` N2: "nothing to change").

### L-3 criteria

- L3-1. The starter's menu shows the goal line in English, and in Spanish after the language switch, on the small
  phone, tablet and computer profiles (newcomer journey); the iPad walk is run or marked "assumed to pass, not tested".
- L3-2. `automata check` on a fresh starter passes (both words present in both languages).
- L3-3. The line passes the drunk-grandma test: one sentence, no game words a newcomer does not know.

## After L-3

The queue and the roadmap mark the 6 rows merged; full stack integration reads 13 of 15 done, 2 dropped or noted. The
owner then says what comes next.

## Reaches

Graphify's index is at 44dce83 (2026-12-02 02:08 UTC) and does not know `orderProblems`, `importFresh` or the
`state` part, so these come from a text search of 83752e5:

- `orderProblems`: core `game/systems.ts` (`sortSets` throws its messages), tools `check/systems.ts`; tests
  `core/tests/features/game/systems.test.ts`, `tools/tests/features/check/systems.test.ts`.
- `importFresh`: tools `check/systems.ts`, `commands/play.ts` (`loadCode`, used by `content`, `play`, `record`,
  `replay`); tests `plays.test.ts`, `play-world.test.ts`, `registry.test.ts`, `starter.test.ts`.
- `wordFields`: tools `check/words.ts`, `commands/check.ts`; tests `check.test.ts`.
- `moveForward`, `addVersionStep`: core `saves/saves.ts`, `saves/version.ts`, `game/game.ts`, `index.ts`; shell
  `start/start.ts` (the version); tests `core/tests/features/saves/version.test.ts`,
  `shell/tests/features/page/version.test.ts`.
- The starter: `create-automata/template/public/screens/menu.json`, its new `messages/`; the newcomer journey and
  `tests/no-content.test.ts`, `scripts/check-line-budgets.ts` (FI-2-r: every reader of a changed folder).
- The test game: `shell/tests/fixtures/test-game/src/game.ts`, which is also every preview link's game.
