# Plan audit 2 (recheck): full stack integration (Framework PR #85)

- Task: recheck only the fix diff `a40799a..1f8a0c6` (spec, `queue.md`, `owner-rules.md`) against audit 1's findings.
- Commit: PR #85 head 1f8a0c6. Code claims checked at `main` abbf686.
- Next step: none of mine; the spec merges on green. Open decisions: none.
- Auditor: Opus 5.5, medium (the same auditor as audit 1).

**Verdict: 1f8a0c6 PASS.**

| Audit 1 finding | Fixed by | Result |
|---|---|---|
| 1. Store shape, home, dependency | I1: `state.store` not enumerable, `state.game` a getter, store in `Context.parts`, core takes `nanostores` 1.5.5, `rebuild` and `step` `set()` it | PASS |
| 2. C4 unreachable; stale `const me` | I1 write rule; HUD keeps the change-only per-frame read beside the subscription; C3 adds the stale-reference test; C4 reworded to an observable check | PASS |
| 3. Step 1's example built the old way | Queue row 1: its example waits on FI-3; Pre-2 waits on "#68 merged"; "Then" item 3 says so | PASS |
| 4. Two language sources; silent override; false claim | `automata.json` `languages` is the one source; `automata check` names both mismatches and refuses a word in two areas (C12); claim dropped | PASS |
| 5. `run` removed before the starter moves | I3 and FI-1b move the template's `main.ts` to `startGame` in the same pull request; C7 adds the newcomer journey | PASS |
| Nits | core `position` trait named; C1 fixture recorded first; I5 and starter patterns named; FI-1a / FI-1b split | taken |

New in this diff: I7 (every shell screen move on anime.js, C13, in FI-1b) and the Pre-11 note. Both match the owner's
04:40 UTC line in `owner-rules.md`. I7's evidence holds: `shell/src/features/screens/moves.ts:7` says "The card and the
knobs stay CSS moves". C13 is a program check (built CSS plus one journey per motion level). Lane stays 2.

Nit (not blocking): C13 is listed before C12; renumber or reorder when the file is next touched.
