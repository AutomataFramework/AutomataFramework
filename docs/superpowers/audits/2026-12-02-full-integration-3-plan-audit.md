# Plan audit 3: full stack integration, the owner's gap picks (Framework PR #86)

- Task: recheck only I8, I9, I10 and C14 to C19, added by PR #86 after audit 2's PASS at 1f8a0c6.
- Commit: PR #86 head b054436 (diff `b30b002..b054436`). Code claims checked at `main` abbf686.
- Next step: the plan thread answers the three Important findings; this auditor rechecks only that change.
- Open decisions: none of mine. Auditor: Opus 5.5, medium (the same auditor as audits 1 and 2).

**Verdict: b054436 FAIL: 3 important.** I9, I10, the Rapier 2D row, C17 to C19 and the queue rows pass. Every
owner card of 04:44 to 04:45 UTC is in the spec and none is reopened. The failures are all in I8 (grouped systems).

## Findings

**1. Important. I8's `start` group has no defined place in a load, a replay, a retry or a new episode.**
REQUIREMENT: C1, C2 (saves and hashes round-trip); C15 ("the `start` group runs once, after `init`").
REASON: `init` runs inside `newState` (`core/src/features/game/game.ts:46`), which `replayPlay`, `recordPlay`,
`tools play`, the shell's new game, retry and next episode all call. A load does not: `rebuild` builds the state from
the save (`saves/saves.ts:59`). If `start` runs outside `newState`, a replay's hash differs from the recorded one. If
it runs again on a load, a `start` system that spawns entities doubles them.
EXPECTED: I8 says `start` runs inside `newState`, right after `init` and before the state is returned, so every path
that begins a game gets it. A load never runs it, because the save already holds what it made. C15 adds a test that
loading a save made after `start` spawned entities leaves the same entity count and the same hash.
FIX: spec I8 and C15.

**2. Important. `when: playing` / `paused` mean nothing inside core's tick, so C15's first half is vacuous.**
REQUIREMENT: C15 ("a set with `when: playing` does not run while paused").
REASON: core has no paused state. The shell stops calling `step` while paused (`shell/src/features/play/session.ts`,
`if (!hooks.playing()) return`), and `State` holds only `outcome` (`game.ts:6-19`). So a system inside a fixed tick
never sees "paused", and the test would pass with run conditions not built at all.
EXPECTED: run conditions read only what is in the state: built-ins over `outcome` (for example `ongoing`, `won`,
`lost`) and a game's own over its store (`when: (s) => s.game.phase === 'aim'`). Drop `paused` from core. C15 tests a
set that is skipped when its condition is false within a tick, and that replays stay equal.
FIX: spec I8 and C15.

**3. Important. I8 never says where a game lists its systems.**
REQUIREMENT: I1's bar ("an agent writes one obvious line"); FI-2 and every example will teach this shape.
REASON: the spec shows `set(...)` calls but not the field on `Game<G>`, the system's signature, or which package
exports `set`. Each builder choice becomes public API that the starter, the test game and every example copy.
EXPECTED: one line each: the field (for example `systems: { start: [...], input: [...], update: [...], late: [...],
draw: [...] }` on `Game<G>`, every key optional); the signature (`(state: State<G>) => void`, `update` and `late`
synchronous and Node-safe like `update`); `set` exported from core, and the 2d draw set from 2d.
FIX: spec I8.

## Nits

- FI-2 waits on FI-1c. If FI-in's card ends "none keeps replays exact" and the owner keeps core's reader, FI-1c never
  happens and the starter waits forever. Write "FI-1c, or FI-in's card answered with keep core's reader".
- C18 says "match" with no tolerance. Say pixel-equal, or name the allowed difference. It also covers only
  `screens/*.svelte`, while I10 says "the shell's screens" (`parts/`, `loading/` and `access/` also have Svelte parts).
  Name the folders.
- C14's "same hash when the sets are listed in a different order" holds only because its three sets form a chain.
  Unordered ties keep listed order, so say that reordering unconstrained sets may change the hash, and that this is a
  version change.

## What passes

- I9: the comparison is lane 1. It has at least three candidates, tests replay exactness, and ends in one owner card,
  and the swap sits behind core's input API so games do not change. Adapter and Command are named.
- I10: the tokens stay, shots are taken before and after on the three profiles, and it ships with I7 in FI-1b.
- I6 and row 13a match the 04:44 UTC card. C19 is a build test that fails by itself.
- C16 and C17 are observable checks. Lanes and models match Settings. The N13 queue line matches the owner's 04:43 UTC
  "1 + 3".
