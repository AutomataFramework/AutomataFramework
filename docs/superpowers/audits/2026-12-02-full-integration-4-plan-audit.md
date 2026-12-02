# Plan audit 4 (recheck): full stack integration, I8 fixes (Framework PR #87)

- Task: recheck only b16380d (the fix for audit 3) and 80c056e (owner 04:55 UTC full words, which touches I8's API).
- Commit: PR #87 head 0558557. That head is those two commits plus a clean merge of `main`. Code claims checked at `main` abbf686.
- Next step: none of mine; the spec merges on green, and FI-1a's plan-audit wait is met. Open decisions: none.
- Auditor: Opus 5.5, medium (the same auditor as audits 1 to 3).

**Verdict: 0558557 PASS.**

| Audit 3 finding | Fixed by | Result |
|---|---|---|
| 1. `start` group had no defined place | I8: runs inside `newState` after `init` (new game, replay, record, `tools play`, retry, next episode), never on a load; C15 checks a load keeps entity count and hash | PASS |
| 2. `paused` meant nothing in a tick | I8: `when` is `(state) => boolean`; `paused` dropped; built-ins come from `outcome`; a game writes its own over its store; C15 tests both | PASS |
| 3. No API shape | I8: `Game<GameState>.systems` with one optional `SystemSet[]` per group, the system and draw-system signatures, core `set`, 2d `drawSet` | PASS |
| Nits | FI-2 waits on "FI-1c, or keep core's reader"; C18 has a 0.1% tolerance and covers `parts/`, `loading/`, `access/`; C14 notes that unordered sets may change the hash | taken |

80c056e matches the owner's 04:55 UTC line in `owner-rules.md`. The rename and the lint rule are in FI-1a, which is
lane 2 (it touches root lint config), with no change of lane.

Nits (not blocking):
- The built-in `over` can never fire in `input`, `update` or `late`. `step` returns before any of them once the state
  has an `outcome` (`core/src/features/game/tick.ts:7`). Say that `over` is for the `draw` group, or drop it.
- I1 still says "`Game<G>` and `state.game` stay". Write `Game<GameState>` to match 80c056e.
