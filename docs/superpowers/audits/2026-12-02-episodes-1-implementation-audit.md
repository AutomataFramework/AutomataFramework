Current task: the one review of Framework #67 (Stage 1e episodes and editions) at c1fd8e3.
Last commit: c1fd8e3 (the PR head this review names; checks rerun at 161fd02, which differs only by the deleted live-state file).
Next step: the builder fixes finding 1, then this reviewer rechecks only that fix.
Open decisions: none for the owner.

# Implementation audit 1: Stage 1e episodes and editions (#67)

**c1fd8e3 FAIL: 1 important**

Reviewed 2026-12-02T01:01:58Z by a fresh session (Fable 5.2, medium). Read from `main` ef3f56b: `REVIEW.md`, the feature map. Read from the pull request: the acceptance criteria, `## Reaches`, both plan audits, and the whole diff `origin/main...161fd02` (44 files). `161fd02..c1fd8e3` only deletes `docs/superpowers/live/claude-project-thread-t58on4.md`, so what ran at 161fd02 stands for c1fd8e3. Lane 2 agreed.

## Findings

### 1. Important: a new game, or a save brought in, writes over a save from a newer version

- UNIT: `packages/shell/src/features/play/session.ts` (`newGame`), `packages/shell/src/features/start/host.ts` (`saves()` rows, `empty`), which feeds `importSlot` in `saves-screen/files.ts`.
- TAG: Important.
- REQUIREMENT: criterion 3 ("a save from a newer version is left out of the list like a damaged one ... and never writes over it"); the feature-map row this pull request adds ("A save from a newer version of the game is not played or written over").
- REASON: the newer save is left out of `saves.list()`, and both "which slot is empty" answers are taken from `list()`. So its slot counts as empty: `newGame` picks it (`session.ts` L113), and the first pause writes the new game over it. Only pressing that slot itself is guarded (`navigate.ts` L128, `session.holds`).
- EVIDENCE: a scratch journey at 161fd02 (not committed), small-phone, Chromium: slot 1 holds a save with `version: 99`; skip, New game, pause; `localStorage` `automata:test-game:save:1` then holds the new game (`"tick":0 ... "episode":"one"`), not the kept text. Failed as written: expected the version 99 file, received the new one. By reading, not run: `host.ts` L57-60 sets `empty: !found` from `list()`, so "bring in a save" (`importSlot`) also takes that slot.
- EXPECTED: no path writes a player's slot (1 to 3) that holds a save this game cannot read because it is newer.
- FIX: decide "empty" by what the slot holds, not by the list: in `newGame` skip a slot where `saves.exportSlot(s) !== ''` and it is not in `list()`; give the `host.ts` row the same answer so `importSlot` skips it too; when no slot is free, fall back only to a slot the game can read. One journey step (or session test) for each: after New game and pause, and after bringing a save in, the newer save's text is unchanged. Files: `session.ts`, `host.ts`, `saves-screen/saves-screen.ts` if the row needs a field, `episodes.spec.ts`. The autosave slot is the game's own mirror and may still be rewritten; say so in the comment.

### 2. Nit: a save made in a locked episode plays in an edition that does not open it

- UNIT: `session.ts` `load`.
- EVIDENCE: scratch journey at 161fd02: reach episode two with `?edition=ultimate`, open the game with no edition, Continue: `state().game.episode` is `two`. Importing a friend's save does the same.
- REASON: `load` takes the save's episode without asking `isOpen`. No criterion covers it (criterion 2 is the pure rule, criterion 6 the next-episode screen), and the lock is in the player's browser anyway, so it does not block. It does make the row "it cannot be played" less than true.
- FIX: when buying a locked episode lands (1f), have `load` refuse an episode this edition does not open, in plain words, without writing over it. Worth a queue row.

### 3. Nit: `Game.version` is never checked

A version of 0, a negative or a fraction is written into the save, and the save schema (`z.number().int().positive()`) then calls every one of the game's own saves "not a save this game can read". `start.ts` could say one plain problem on the page for a version that is not a whole number of 1 or more.

### 4. Nit: `next-episode` is now a word the shell keeps

`navigate.ts` L140 drops any `next-episode` event when the next episode is not open, also in a game with no episodes file, where a flow could have used that event name for its own button. Say so beside `nextEpisodeName`, or drop it only on a state that shows the next-episode screen.

### 5. Nit (from plan audit 2, still open): `nextEpisode` calls `this.save()`

Works as called today (`session.nextEpisode()`); a detached call would lose `this`. Fix when the file is next touched.

## The plan audits, against the build

- **Carry stored per save:** yes. `episode` and `carried` are optional fields of the save file (`saves.ts` `write`, `aboutOf`), written with every save and the autosave (`session.ts` `save`), read back by `load`. `version.test.ts` "two slots keep their own carry" passes.
- **Retry keeps episode, carry and slot:** yes. Both retry sites in `navigate.ts` (L109, L146) call `session.retry()`, which only takes a new seed. The journey presses Try again in episode two and finds episode two with 3 carried.
- **Newer-version saves:** left out of the list with the plain words on picking the slot: yes (`parse` refuses, so `list`, `read` and `importInto` agree; the journey asserts the alert text and that the slot is unchanged). Never written over: **no**, finding 1.
- **Replays record episode and carry:** yes. `recordPlay` takes the whole `Start`, `Play` keeps both when present, `replayPlay` starts from them; the 200-case property test passes through a JSON round trip, and a play of a game with no episodes has the keys it always had.

## Reaches (Graphify, index at fba5a89)

Callers match `## Reaches`: `createSaves` (shell `begin()`, `saves.test.ts`, `world.test.ts`), `recordPlay` and `replayPlay` (`tools` `record.ts` and `replay.ts`, `plays.test.ts`, `world.test.ts`, `world/replays.ts`), `flowProblems` (`loadFiles`, `flow.test.ts`), `createSession`, `createNavigator` and `loadFiles` (only `begin()`). `session.load` changed from a boolean to a result; its one caller is `navigate.ts`, changed with it. No caller left out.

## Design patterns

Type Object for episodes and editions, the flow file as the State machine, the next-episode screen built from data like the question screen (`screenOf` is the one place a screen is chosen), and a small Chain of Responsibility for version steps with its "missing step means no change" rule written down: all fit, as the plan audits said. `isOpen`, `nextAfter` and `nextEpisodeScreen` are pure and tested as such.

## Checked (at 161fd02, by this reviewer)

- `pnpm lint`: pass. `pnpm typecheck`: pass (205 files, svelte-check 0 errors). `pnpm test`: 366 pass, 0 fail. `pnpm knip`: nothing unused. Line budgets: core 1588 of 3500, shell 2890 of 5000.
- Shell journeys, Chromium: small-phone and computer, 69 pass, 2 skipped, including all six in `episodes.spec.ts`. The 15 tablet runs failed at `browserType.launch` (WebKit does not start in this container), so tablet and phone-webkit were not tested here; CI is their check.
- `compile:words` run again: `compiled/` comes out the same as committed.
- CI at c1fd8e3 when read: lint, typecheck, test, build, budgets, private-names, commit-authors green; browser pieces 1 and 4 green, 2, 3, 5 and 6 still running. The coordinator reports all six green at 161fd02.
- Words (English and Spanish) are plain, and each next-episode screen has one main button. No private game name. No existing assertion changed; the changed tests are the ones the body names.
- Shared with #68 and the 3D stage build: `compiled/` and one line of `saves.ts`; the second to merge regenerates `compiled/` and reruns the journeys, as the body says.
