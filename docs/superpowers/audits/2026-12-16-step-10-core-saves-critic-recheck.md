6c9f3ad PASS

- Task: Gauntlet critic recheck on Framework draft #234 (step 10 S10-1), lens core saves, round 2 of 2: the fix only.
- Last commit judged: 6c9f3ad (round 1 judged 468437a, audit cherry-picked as 104feb1). The critic commits only this file.
- Next step: none for this critic; core saves pass.
- Open decisions: none.

# Step 10 critic recheck: core saves (6c9f3ad)

Critic, Opus 5.5, medium. Rechecks only `468437a..6c9f3ad`: `saves.ts` (6 lines), `earlier.test.ts` (+35),
`saves.test.ts` (+2), and the round 1 audit file. Nothing else moved.

**Verdict: 6c9f3ad PASS. I1 fixed; N1 and N2 fixed; N3 and N4 left as notes, as the builder said.**

## What ran (at 6c9f3ad, this container)

- `bun test --isolate packages/core packages/shell/tests/features`: 748 pass, 0 fail.
- Each fix's test was checked to fail when its fix is undone, then the file was put back with `git checkout`:
  - I1: round 1's mutation 3 (`offered` refuses only `'empty'` and `'reads'`) makes the new test "an earlier save is
    never offered or put back over a save from a newer version" fail on `earlierOf`. Before the fix nothing failed.
  - N1: putting `remove`'s old order back (newest first, then `:before`) makes "a delete the store half refuses ..."
    fail: the newest key is gone and `:before` is left behind.
  - N2: dropping `Number.isInteger` from the format test makes the `format: 1.5` table row read `'newer'` and fail.

## Findings

- I1: fixed. The new case covers `stateOf` `'newer'`, `earlierOf` undefined, no `playable()` row, and `restoreEarlier`
  failing with one problem and the store unchanged.
- N1: fixed. A refused `:before` delete now changes nothing; a refused newest delete after it leaves a slot with no
  earlier save, which loses nothing.
- N2: fixed for both the format and the game's version.
- No new findings.
