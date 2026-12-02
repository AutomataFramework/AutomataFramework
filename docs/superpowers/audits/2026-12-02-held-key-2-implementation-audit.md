Current task: recheck of the fix for Framework #111 (queue row 3-k), round 2.
Last commit: 64692cf examined (the pull request's head); this file is the reviewer's only change.
Next step: none for the reviewer; the pull request merges once CI is green on its head.
Open decisions: none. The owner's card is recorded as answered "Same as the pad" (owner-rules, 15:46 UTC).

# Implementation audit 2: a key held from a menu, the fix (#111)

**64692cf PASS**

Reviewer: Fable 5.2, medium, the same reviewer as audit 1. Read: only the diff ce61985..64692cf.

## What changed since ce61985

- 9fabce1: one line in `docs/superpowers/owner-rules.md`, the owner's answer to the held-key card. Read as a
  record; the card itself was not read from this session.
- af90343: the fix. `onDown` in `packages/core/src/features/input/read.ts` returns early when the key is already
  held, so a repeated `keydown` is not a new press. One unit case in `held-key.test.ts`, one journey in
  `inputs.spec.ts` with its row in `features.md`, the queue row now names #111, the comment in `navigate.ts` is
  brought up to date.
- 2cee161: audit 1, cherry-picked from 498b2a9, the file unchanged.
- 64692cf: one new queue row (3-s). No code.

## Finding 1 (Important): fixed

- The unit case is the probe from audit 1: Enter down, read, two more `keydown`, `forget()`, read gives `['change']`.
- The journey is the browser probe from audit 1: Space held in play, `pause`, two repeated `keydown`, `resume`,
  more than 5 jump ticks in 10. It passes at 2cee161; the same walk gave 0 at ce61985.
- Side effects looked for: a repeat no longer sets "last used" to keys, which only matters while a key is held and
  another device is used, and is right. A press that came and went between two reads still counts once, as `keyup`
  takes the key out of `held` first. Criteria 1 to 3 still pass.

## Nits 2 and 3: done

## What ran (cloud container, Node 22, bun 1.4.4)

At 2cee161, whose code is the same as 64692cf (the one commit after it adds a queue row):

- `pnpm test`: 562 pass, 0 fail.
- `pnpm lint`: clean. `pnpm typecheck`: no errors.
- Playwright `inputs.spec` and `menus.spec` on `computer` (Chromium): 12 pass, 1 skipped by profile.
- Not run here: `small-phone`, `tablet`, `access`, `settings`, core `input.spec`; nothing was run at 64692cf itself.
  Real iPad and real gamepad: not tested. CI on 64692cf was not read.
