- Current task: plan audit 2 (recheck) of `docs/superpowers/specs/2026-12-02-full-integration-leftovers-design.md`
- Last commit examined: 7b24301 (plan revision 2), 770c9cf (live state)
- Next step: none for this auditor; L-1 waits on the owner's go for code, L-3's FI-2-n on D1
- Open decisions: D1 (the starter's one English words file against `tests/no-content.test.ts`), the plan's own card

**7b24301 PASS**

# Full stack integration leftovers: plan audit 2 (recheck)

Auditor: Opus 5.5, medium, the same session as audit 1. Started 2026-12-02 18:11 UTC. Docs only. Read only the
diff 46f626d..7b24301 of the plan, plus the files each fix names, at 7b24301. Revision 2 is signed as written on
Fable 5.2, medium.

## Findings of audit 1

| Finding | Recheck | Evidence |
|---|---|---|
| I1 plan on Opus | fixed | header names Fable 5.2, medium, thread "Rewrite leftovers plan on Fable" |
| I2 L-1 touches core | fixed | table names `packages/core/`; `orderProblems` keeps `string[]`, new `orderProblemDetails`; L1-7 keeps the four core tests unedited; thrower named `ordered` |
| I3 second `set('move'` line | fixed | `nth` on the detail, `lineOfSet(lines, name, nth)` with the old fallbacks; L1-1 covers the one-line case |
| I4 starter `es`, newcomer journey | fixed | English only, `languages: ["en"]`; the journey's three changes named with why; L3-2, L3-3 |
| I5 old save's records | fixed | both records written out with `shape2D`; one shared constant; L2-4 checks `shape2D` and `#ffd23f` at a star's middle. `restore` adds a `true` tag trait (`snapshot.ts`, `value === true && entry.schema === '{}'`), so `star: true` loads |
| N1 to N6 | fixed | Reaches now `start.ts:140-161` and the three `parse` readers (files exist at 7b24301); `entities: []` (L2-2); `tooOld` dropped with a reason; part `world`; import on the saves screen; Node floor and L1-6 |

## The two new points

- D1, `tests/no-content.test.ts`: confirmed. Its planted list holds
  `packages/create-automata/template/messages/en.json` among the files it must catch (`planted.slice(0, 5)`), so the
  starter's words file cannot ship without changing that check. The plan names the exact change (allowed list, the
  planted file moves to let through, `template/messages/es.json` planted as still caught) and L3-4 bounds the diff.
  Criterion 13 is a check the owner's spec set, so asking the owner first is right; L-3's FI-2-n waits on it and
  FI-3-c does not.
- L2-3, per-version order: sound. Today `parse` runs each part through all versions in turn (`moveForward` per part);
  a `world` step needs the `game` its own version's step made, so game 1, world 1, game 2, world 2 is the order that
  is correct, and `carry` stays as today.

## Nit

- N7. The Reaches line says `ordered` is at line 143 of `systems.ts`; it starts at 142 and throws at 144. No effect.

## Verdict

7b24301 PASS. No important finding left. Code still waits on the owner's go (17:58 UTC hold) and FI-2-n on D1.
