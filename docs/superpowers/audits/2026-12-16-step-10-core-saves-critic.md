468437a FAIL

- Task: Gauntlet critic on Framework draft #234 (step 10 S10-1), lens: core saves (`stateOf`, `earlierOf`, `playable`,
  `restoreEarlier`, damaged-save recovery) and their edge-case journeys. Round 1 of at most 2.
- Last commit judged: 468437a. The critic commits only this file.
- Next step: the builder fixes I1 (and N1 if it likes); this critic rechecks only that fix in round 2.
- Open decisions: none.

# Step 10 critic: core saves (468437a)

Critic, Opus 5.5, medium. Spec: `docs/superpowers/specs/2026-12-16-step-10-episodes-and-editions-design.md`,
criteria 1-4 (core) and the core side of 6 (the journey's storage cases). Bar: the spec's checks and the mockup.

**Verdict: 468437a FAIL: 1 Important, 4 Nit.**

## What ran (at 468437a, this container)

- `bun test --isolate packages/core packages/shell/tests/features`: 746 pass, 0 fail.
- `playwright test earlier-save.spec.ts`, small-phone and computer (Chromium): 32 pass, 2 skipped (touch on computer,
  by design). Not run: `tablet` (WebKit), none here.
- Mutations, each by hand on `src/`, each put back with `git checkout` before the next:
  1. `keep` moves the present text whether or not it reads: 2 tests fail (the damaged-newest case and the property). Good.
  2. `offered` offers whenever the slot is not empty: 3 tests fail. Good.
  3. `offered` offers when the newest is `'newer'` (refuses only `'empty'` and `'reads'`): **0 of 496 core-saves and
     shell unit tests fail.** See I1.
- Graphify (index at de83a0f, the PR's base): `createSaves` has 13 callers, 11 core tests, shell `start.ts begin()` and
  `session.test.ts make()`; all are in the runs above.

## Important

**I1. Nothing fails if an earlier save is offered, or put back, over a save from a newer version.**
- What is wrong: criterion 3 says `restoreEarlier` fails, changing nothing, "when the newest is not damaged", with a
  case for each. The cases cover a newest that reads and a slot with nothing earlier, never a newest that is `'newer'`.
  The code is right today (`earlier.ts` `offered`: `stateOf(slot) !== 'damaged'`), but the check that guards it does
  not exist, so it does not fail by itself.
- Why it matters: this is the one way the feature can lose a player's progress. A player saves on version 2 (so the
  slot's version 1 save moves to `:before`), then opens a cached version 1 page: the newest is `'newer'`, the earlier
  reads. If `offered` ever loosens, the card offers "Load the earlier save" and `restoreEarlier` writes the old save over
  the newer one, which the spec says is "kept for an update, never written over".
- Evidence: mutation 3 above; `earlier.test.ts` "restoreEarlier fails ... when there is nothing to put back" loops over
  slots 1 (damaged, nothing earlier), 2 (reads), 3 (empty), 9 (unknown) only; `save-cards.spec.ts` seeds slot 1 at
  `version: 999` with no `:before` key.
- Expected: a test that goes red under mutation 3.
- Bounded fix: in `earlier.test.ts`, a case that writes slot 1 twice, then sets its newest to the same file with
  `version: 999`, and checks `stateOf` is `'newer'`, `earlierOf` is undefined, `playable()` has no row for it, and
  `restoreEarlier` fails with one problem and the store unchanged (the existing loop's `new Map(data)` compare). Run
  mutation 3 again to see it red.

## Nits

**N1. A delete that half-fails can bring a deleted save back later.** `remove` empties the newest key, then the
earlier one; if the store throws on the second, the slot reads `'empty'` but keeps its old `:before`. `keep` never
touches `:before` when the slot is empty, so after the next write, and that write being damaged, the save the player
deleted is offered. Needs a store whose `remove` throws midway, so rare in a browser. Fix, either: empty `:before`
first in `remove`, or have `keep` forget `:before` when the present text is `null` (an empty slot keeps nothing
earlier). The property test's store never refuses a `remove`; one that does would show it.

**N2. A broken format number can read as "newer".** `parseWhole` marks a failed upgrade `newer` when `format >
newest('save')`, without the integer test `upgrade` uses, so `format: 1.5` is "From a newer version of the game"
where the spec's rule says damaged. Fix: `Number.isInteger(format) && format > newest('save')`, plus a table row.

**N3. DRY: the earlier save's row is built twice.** `about` in `saves.ts` repeats `list()`'s `savedAt / tick /
played` mapping, and runs `keptPlayed` on a value `parseWhole` already ran it on. One small `rowOf(file)` used by both
would do.

**N4. One test proves less than its name.** "a page that closes between the two sets ... the next write moves it
again" sets `:before` by hand to the same text the next write moves there, so the before and after are the same string
and a write that skipped the move would also pass. A second write with different text, checking `:before` changed to
it, would show the move.

## Checked and fine

- Criterion 1: every table row reads as the spec says; an unknown slot, `''` and `'../1'` are `'empty'`; a throwing
  version step is `'damaged'` and nothing throws out of `stateOf`, `list`, `playable`, `read`, `aboutOf`.
- Criterion 2: one read of the slot per write, at most three sets with the picture retry; a refused move keeps the old
  earlier save and still writes; both keys emptied by `remove`; `exportSlot`, `read`, `aboutOf`, `list` read only the
  newest; the 200-run property holds and goes red under mutation 1.
- Criterion 3: `earlierOf`, `playable` order and shape, `restoreEarlier` byte for byte with the same `hashState`,
  `aboutOf` episode and carry after it, and a refusing device changing nothing.
- The ready pick (step 9) never hands a damaged newest over: `prepare` reads with `saves.read`, which fails on it.
- Storage: each slot can now hold two saves with pictures (at most 24 000 characters each). The picture retry covers
  a full device; noted, no change asked.
