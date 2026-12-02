Current task: lane 2 review of Framework #111 (queue row 3-k, a key held from a menu), round 1.
Last commit: ce61985 examined (the pull request's head); this file is the reviewer's only change.
Next step: the builder fixes finding 1 and messages this reviewer, who rechecks only the fix.
Open decisions: the owner's card "Should a key held down from a menu count in the game right away?" is still open.

# Implementation audit 1: a key held from a menu (#111)

**ce61985 FAIL: 1 important**

Reviewer: Fable 5.2, medium. Read from `main` (2a65fec): `REVIEW.md`, `docs/superpowers/features.md`. Read at
ce61985: the body's criteria and `## Reaches`, the whole diff (6 files, +124 -8), `read.ts`, `navigate.ts`,
`session.ts`.

## What ran at ce61985 (cloud container, Node 22, bun 1.4.4)

- `pnpm test`: 561 pass, 0 fail.
- `pnpm lint`: clean. `pnpm typecheck`: no errors (289 files, 18 Svelte files).
- Playwright `inputs.spec` on `computer` (Chromium): 8 pass, 1 skipped by profile, the new Enter journey among the
  passes.
- Not run here: `small-phone`, `tablet`, `menus`, `access`, `settings`, core `input.spec`. Real iPad and real
  gamepad: not tested.
- CI on ce61985 as read from GitHub at 15:48 UTC: `lint`, `budgets`, `rules`, `plan`, `preview` passed; `gate`
  failed; `test`, `typecheck`, `build` and the six browser pieces were cancelled. Not judged here.

## Reaches (Graphify, index at 44dce83, plus a text search at ce61985)

- `readInputs` callers: shell `createSession` (`play/session.ts:56`) and 2d `readControls` (`run/controls.ts:33`).
  Both are in the body.
- `forget()` has one caller, shell `navigate.ts:76`, as the body says. Examples and Editors do not call it.
- Graphify links no test to `read.ts` by a call; the tests in the body were found by text and they exist.
- No exported name or type changed. No caller is left out.

## Criteria

| Criterion | Result |
| --- | --- |
| 1. Enter held from "New game" does not jump; Enter pressed again jumps | Met (unit and journey pass) |
| 2. A tap button is not switched on by a held-over key | Met (unit) |
| 3. An arrow held from the menu walks at once | Met (unit) |
| 4. A key pressed in play and held through pause and back stays held | **Not met on a real keyboard: finding 1** |
| 5. Feature map row and queue row | Met (nit 2) |

The changed test (`mouse.test.ts`, the forget case) was read first. It was not loosened: it now presses Space in
play, reads once, then forgets, and it gained an assertion. The old menu case moved to `held-key.test.ts`.

## Findings

### 1. A key held from play is dropped on resume when the pause was not made by a key

UNIT: `packages/core/src/features/input/read.ts`, `onDown` and `forget()`.
TAG: Important.
REQUIREMENT: criterion 4, "A key pressed in play and held through pause and back stays held".
REASON: a held key repeats `keydown`. `onDown` adds every `keydown` to `keysPending`, repeats included, and nothing
reads while a menu is up, so at `forget()` a key held since play looks like a key pressed on the menu and is held
over. Before this change a repeat did no harm.
EVIDENCE: two probes at ce61985, both removed after.
- Unit: Space down, `read()` gives `['change']`, two more `keydown` for Space (the repeat), `forget()`, `read()`
  gives `[]`. Expected `['change']`.
- Chromium, the test game: Space down in play, `send('pause')` (what the HUD's pause button and the pad's Start
  send), `keyboard.down('Space')` again (Playwright's repeat), `send('resume')`, 10 ticks: 0 jump ticks. The same
  walk with no repeat: more than 5.
A pause by Escape hides it, since the newest key takes over the repeat. A pause by the mouse, by touch or by the
pad's Start does not.
EXPECTED: Space held from play keeps jumping after the resume, however the pause was made.
FIX: in `onDown`, a `keydown` for a key already in `held` is not a new press: add to `keysPending` only when the key
was not held (or when `event.repeat` is not true). Add the unit case above to `held-key.test.ts`, with the repeat in
it. Files: `read.ts`, `held-key.test.ts`, and `inputs.spec.ts` if a journey is wanted.

### 2. The queue row names no pull request

UNIT: `docs/superpowers/queue.md`, row 3-k.
TAG: Nit.
REASON: it reads "done: Framework PR (...)" with no number; rows 3-p and 3-r name #104.
EXPECTED: "done: Framework #111 (...)".
FIX: one word in `queue.md`.

### 3. A comment in the shell is out of date

UNIT: `packages/shell/src/features/navigate/navigate.ts:74`.
TAG: Nit.
REASON: it says "A key pressed after this, or still held, is the game's". A key pressed on the menu and still held
is now the menu's for a button.
FIX: when that file is next touched.

## Notes

- The behaviour is the recommended answer on an open owner card. If the owner picks the other answer, this changes
  and the recheck covers it.
- A hook error in this session: `git -C <review worktree> checkout -- <file>` was refused with "The rule hooks ...
  were not run for this call". It was not worked around. The probe edit stays in the reviewer's throwaway worktree,
  which is not committed or pushed.
