Current task: plan audit 2 (recheck) of Framework #67 (Stage 1e episodes and editions), fixes at dd11f1c.
Last commit: dd11f1c (the PR head this recheck read).
Next step: none for this auditor; the one review of the implementation follows.
Open decisions: none.

# Plan audit 2: Stage 1e episodes and editions (#67), recheck

**dd11f1c PASS**

Rechecked 2026-12-02T00:54:45Z by the round 1 auditor (Opus 5.5, medium). Read only what answers round 1 (`2026-12-02-episodes-1-plan-audit.md`, at c7091ff): the PR body at dd11f1c and the diff 19f12b0..dd11f1c of `plays.ts`, `saves.ts`, `version.ts`, `session.ts`, `navigate.ts`, `flow.ts`, `start.ts`, `page.ts`, and the tests named below. Not rerun here: the builder's run is recorded in the PR body ("Checked (dd11f1c)"), and CI is the check for tablet and phone-webkit.

## Round 1 findings

1. **Replays of a later episode (Important): fixed.** `recordPlay` takes `Start`; `Play` has optional `episode` and `carried`, left out when absent; `replayPlay` passes them to `newState`. Evidence: `plays.test.ts` "property: a play of a later episode, with what it carried, replays to the same end" (200 cases, through a JSON round trip) and "a play of a game not in episodes is written as it always was" (keys unchanged, so existing plays and hashes do not move). The `tools` flags are named as a later row in the body.
2. **Carry per episode, not per save (Important): fixed.** `carry.ts` is gone; `episode` and `carried` are optional fields of the save file, written by `write(slot, state, about)` and read by `aboutOf`; the session holds them in memory for Retry. Evidence: `version.test.ts` "two slots keep their own carry: one playthrough never takes another one's".
3. **Retry and the refused save (Important): fixed.** (a) Both `retry` sites in `navigate.ts` call `session.retry()`, which keeps slot, episode and carry with a new seed; the journey `episodes.spec.ts` L71-74 presses Try again in episode two. (b) The version check is in `parse`, so `list`, `read` and `importInto` agree (comment in `saves.ts`); `load` returns the problem and `navigate` shows `message fix` in the notice, and a slot that holds an unreadable save is not overwritten (`session.holds`). Evidence: `version.test.ts` "left out of the list, like a damaged one"; `episodes.spec.ts` L116-137 asserts the plain words.
4. **`## Reaches` (Important): fixed.** It names `events.spec.ts`, `access.spec.ts`, `flow.test.ts`, `recordPlay`/`replayPlay` with `record.ts`, `replay.ts` and the core tests. The test game keeps its win screen (new main button "Next episode"), so the journeys that assert `screenIs(page, 'win')` still hold, and `## Tests changed` says no existing assertion changed.
5. **Second version chain (Nit): addressed.** `version.ts` doc comment says why a missing game step means no change where `upgrade` refuses; steps are keyed by game id, so two games on one page do not share steps.
6. **Next-episode buttons depend on the flow (Nit): addressed.** `flowProblems` requires `next-episode` and `main-menu` on any state showing `next-episode`, and an episodes file; tested in `flow.test.ts`.
7. **Shared files (Nit): addressed** in the body ("the second to merge takes main in, regenerates `compiled/` and reruns every journey"), now also naming 1b part B (#68) and one line of `saves.ts` for the 3D build.

## New, from the fix diff

- **Nit:** the refused-save notice is the core problem's English text (`version.ts` `newerVersion`), not a shell word, so it does not change with the language setting. Every core problem is English today, so this matches the codebase; translating problems is a later row, not this one.
- **Nit:** `nextEpisode` calls `this.save()`; it works because the navigator calls it as `session.nextEpisode()`, but a detached call would lose `this`. Naming the object (or a local `save`) would remove the trap when the file is next touched.

No new Important finding. Design patterns unchanged from round 1 and fit.
