Current task: plan audit 1 of Framework #67 (Stage 1e episodes and editions), plan in the PR body at c7091ff.
Last commit: c7091ff (the PR head this audit read; main at 160e329).
Next step: the builder fixes findings 1 to 4 in the plan (PR body), then this auditor rechecks only those.
Open decisions: none for the owner.

# Plan audit 1: Stage 1e episodes and editions (#67)

**c7091ff FAIL: 4 important**

Audited 2026-12-02T00:35:14Z by a fresh session (Opus 5.5, medium). Read from `main` 160e329: `REVIEW.md`, the review skill, `docs/superpowers/queue.md`; the code the plan names (`core` game, saves, upgrade, plays; `shell` session, navigate, flow, start, page, error, formats; the test game fixture and the journeys). Graphify index at 160e329 (same as `main`): callers of `createSaves`, `createFlow`, `flowProblems`. Lane 2 agreed.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or incomplete integrations. Do your best work.

## Findings

### 1. Important: a play recorded in a later episode cannot be replayed

- UNIT: `core/features/plays/plays.ts` (`recordPlay`, `replayPlay`, `Play`) and `tools` `record`/`replay`/`play` commands.
- REQUIREMENT: plays replay to the same hash (core's `plays.test.ts`, `world.test.ts`, the `replay` tool); criterion 4 makes `init` read `start.episode` and `start.carried`.
- REASON: `Start` gains `episode` and `carried`, which change what `init` builds, but a `Play` records only `seed` and `players`, and `replayPlay` calls `newState(game, { players, seed })`.
- EVIDENCE: `plays.ts` L19-23 takes `{ players; seed }`, L54 rebuilds with only those; the test game's `init` will read `start.episode` (plan, "Test game"). A play of episode 2 replays as episode 1 with nothing carried, so `same` is false.
- EXPECTED: a play keeps the whole `Start` it began from and replays from it.
- FIX: `recordPlay` takes `Start`; `Play` gains optional `episode` and `carried` (optional, so format 1 files still read and existing hashes do not move); `replayPlay` passes them to `newState`. One property test: record a play with `episode` and `carried`, replay it, `same` is true. Files: `plays.ts`, `plays.test.ts`. The `tools` CLI flags for an episode can be a later queue row.

### 2. Important: the carry is kept per episode, not per save, so Retry and Continue can pick up another playthrough's carry

- UNIT: planned `core/features/saves/carry.ts` (`createCarry`, "one key per episode").
- REQUIREMENT: criterion 4 ("A save remembers its episode, so Continue goes back to the right one"); the plan's "retry keeps the episode and its carry".
- REASON: there are three slots. Win episode 1 in slot 1 (keeps carry A), then win episode 1 in slot 2 (overwrites with carry B). Continue slot 1 (episode 2), lose, Retry: `take(1)` gives B, not A.
- EVIDENCE: `saves.ts` `slots = ['auto','1','2','3']`; the plan keys the carry by `gameId` and episode only.
- EXPECTED: the carry an episode started with travels with that save.
- FIX: keep `carried` in the save file next to `episode` (both optional, old files still read), and have the session hold it in memory for Retry; drop `carry.ts`, or key it by slot. One test: two slots win episode 1 with different carries; Retry in each starts with its own. Files: `saves.ts`, `session.ts`, their tests.

### 3. Important: Retry is not wired, and a refused save has no way to the screen

- UNIT: `shell/features/navigate/navigate.ts` and `play/session.ts`.
- REQUIREMENT: the plan ("retry keeps the episode and its carry"); criterion 3 ("a save from a newer version is refused in plain words").
- REASON (a): `navigate.ts` calls `session.newGame()` for `retry` in two places (L97 in `onFailed`, L131 after `flow.send`). `newGame` picks a fresh empty slot and seed, and in the plan it "starts the first open episode", so Retry in episode 2 would drop to episode 1 in another slot. The plan lists only `screenOf` and the `next-episode` event for `navigate.ts`.
- REASON (b): `session.load` returns `false` and drops the problem (`session.ts` L101-103); `continue` and `slot-*` then do nothing or start a new game (`navigate.ts` L114-127). `list()` "stays as it is", so if the version check sits only in `read`, a newer save is listed, Continue shows, and pressing it does nothing. "Update the game, then try again" never reaches the player.
- EXPECTED: Retry restarts the same episode with its carry in the same slot; a newer-version save is either left out of `list()` (as damaged ones are) or its problem is shown with the existing notice.
- FIX: add `session.retry()` and call it from both `retry` sites; check the version in `parse` so `list()`, `read` and `importInto` agree, and pass the problem text to `navigator.notice` on a failed load. One journey or unit test each: Retry after a lose in episode 2 stays in episode 2; a save with `version: 99` is refused with the plain words. Files: `navigate.ts`, `session.ts`, `saves.ts`, their tests.

### 4. Important: `## Reaches` misses journeys and a test that the change reaches

- UNIT: the PR body, `## Reaches` and `## Tests changed`.
- REQUIREMENT: `REVIEW.md` Order 2 (a caller left out is Important).
- EVIDENCE: the test game's win moves to `next-episode`, but these also reach the win screen: `events.spec.ts` L37 (`screenIs(page, 'win')`), `access.spec.ts` L128-135 (win by keys). `files.spec.ts` (named) does not win. `flowProblems` gains a parameter; Graphify lists its callers as `page.ts` `loadFiles` and `shell/tests/features/flow/flow.test.ts` L74; the test is not named. `recordPlay`/`replayPlay` (finding 1) are not named.
- EXPECTED: Reaches names `events.spec.ts`, `access.spec.ts`, `flow.test.ts`, and `plays.ts` with its tests; `## Tests changed` says which win assertions move and why.
- FIX: PR body only.

### 5. Nit: a second chain of version steps beside `upgrade`

`core/features/upgrade/upgrade.ts` already is the Chain of Responsibility for file formats (`addUpgrade(kind, from, step)`, refuses a newer file with "Update the game, then try again."). The plan adds `addVersionStep`/`moveForward` with a different rule (a missing step is "no change", where `upgrade` refuses). Both are defensible, but build `version.ts` on the same `Step` map shape and say in its doc comment why a missing game step means no change, so the two do not drift.

### 6. Nit: the next-episode screen's buttons depend on the game's flow

The built-in screen's `Play it` (`next-episode`) and `Main menu` (`main-menu`) only work if the game's flow state for it lists those events in `on`; `main-menu` outside the error screen is handled only by the flow (`navigate.ts` L129; the error screen's own handling is L102). Have `flowProblems` require both events on any state that shows `next-episode`, so "Main menu is always there" (criterion 5) cannot become a dead button. A `Screen` text item takes no parameters (`formats.ts` L37), so name the episode in the title (its `name` word) and keep the line a fixed shell word, as the plan implies.

### 7. Nit: shared files with the parallel 1b slices

No ownership clash: 1b part A owns `core/input`, shell `remap/`, `touch-controls/`, `settings/`, `access/`; 1c is a spec only (#66). 1e leaves `Shell.svelte` and `host/` alone, which is smaller than its queue row ("one line in Shell.svelte"). Shared with both 1b parts: `packages/shell/messages/*.json`, the generated `packages/shell/compiled/`, and the test game fixture (`flow.json`, `src/game.ts`, `src/main.ts`, its messages). The second to merge regenerates `compiled/` from the merged messages, never hand-merges it, and reruns every journey.

## Design patterns

Type Object for episodes and editions (data, not code) fits. Keeping the flow as the State machine and making `next-episode` a data-built screen like `questionScreen` (`error.ts` L18) fits and needs no new view kind. A `screenOf(name)` lookup in place of `screens.get` keeps the navigator the one place a screen is chosen. Chain of Responsibility for version steps fits; see finding 5. `isOpen` as a pure function is right.

## Checked

- Line budgets at 160e329: core 1394 of 3500, shell 2736 of 5000 (`bun scripts/check-line-budgets.ts`); room for this slice.
- No private game name in the plan.
- `newState` unchanged, so goldens and existing hashes do not move, provided finding 1 keeps new `Play` fields optional.
