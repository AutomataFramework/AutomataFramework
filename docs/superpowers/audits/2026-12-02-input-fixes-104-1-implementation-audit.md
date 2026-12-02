# Implementation audit 1: input fixes, pull request #104 (queue rows 3-p and 3-r)

- Current task: review of #104 at `da77e9a` (the change `9143a27` plus the merge of `main`), lane 2, one reviewer
  (Fable 5.2, medium).
- Last commit: this audit file only, on `claude/project-thread-8z8pnk`.
- Next step: the builder fixes the 2 open Important findings and messages this reviewer, who rechecks only the fix.
- Open decisions: one product choice for the owner, through the coordinator (see "Product choice").

**Verdict: `da77e9a` FAIL: 2 important.** Both fixes do what the rows ask and are in the right place. What blocks
is a stranded arrow key and two missing feature-map rows. The conflict with `main` (finding 1) was found at
`9143a27` and is fixed by the merge `da77e9a`.

Read from `main`: `REVIEW.md`, `docs/superpowers/features.md`. Read at `9143a27`: the body, `## Reaches`, the diff
(9 files, +199 −14). The checks at `9143a27` had run by 2026-12-02T13:54:57Z (from `date`). The merge was then read
(one hand-resolved line in `start.ts`, both sides kept) and the checks run again at `da77e9a`: `pnpm lint`,
`pnpm typecheck` and `pnpm test` (553 pass) pass; `inputs.spec.ts` and `top-bar.spec.ts` on computer and
small-phone, 22 pass and 10 skipped by profile, with #100's "a pad alone presses Click to try" among the passes;
the shell line budget reads 5227 of 5300. CI on `da77e9a` was not read.

## What was checked

| Check | Result at `9143a27` |
| --- | --- |
| `pnpm lint` | pass |
| `pnpm typecheck` | pass (282 files, svelte-check 0 errors) |
| `pnpm test` | 549 pass, 0 fail |
| Playwright `inputs.spec.ts` and core `input.spec.ts`, computer and small-phone | 16 pass, 5 skipped by profile |
| CI on the head | all 20 check runs success (read from GitHub) |
| Tablet (WebKit) | not run here: the container has no WebKit. CI ran it. |
| Real iPad and real gamepad | assumed to pass, not tested |

Graphify (index `44dce83`) and a text search at the head agree with `## Reaches`: `bindKey` is called by
`createCapture` and `remap.test.ts`; `createCapture` by `begin` in `start.ts`; `readInputs` by `createSession`
(shell) and `readControls` (2d); `forget()` only by `navigate.ts` line 76. No caller is left out.

## The reviewer's own walk (computer, Chromium, the built test game)

| Step | Seen |
| --- | --- |
| Pad A held on "New game" for 15 ticks of play | 0 jump ticks |
| Start pauses, pad A held on "Resume" for 15 ticks | 0 jump ticks |
| A let go and pressed again in play, 10 ticks | 13 jump ticks |
| Jump given ←: key caps | "Move: Arrows", "Jump: ←" |
| Kept settings, before and after a reload | `move: ["", ArrowRight, ArrowUp, ArrowDown]`, `jump: [ArrowLeft]` |
| Then Jump given J: → held 20 ticks | walks +60 |
| Then Jump given J: ← held 20 ticks | walks 0, jumps 0 (finding 2) |
| Jump given Enter, Enter held on "New game" | 16 jump ticks (Pre-existing 1) |

Pictures: `/mnt/project-files/audits/input-fixes-104-screens/review-9143a27/`.

## The questions asked of this review

- **Root cause, in our own reader?** Yes. 3-p is fixed in `readInputs` (`core/features/input/read.ts`), where the
  press is read, not in the screens. 3-r is fixed in `bindKey`, where the place was lost. No library, no timing hack.
- **Keys, pad, touch?** Pad: fixed, for "New game" and "Resume". Touch and the mouse never had it (a tap acts as it is
  let go; a click on a menu is not on the picture), and their journeys still pass. Keys have the same fault for one
  key, Enter (Pre-existing 1).
- **Does it fit #100's Click to try?** In behaviour, yes: Click to try counts a pad press only once every pad button
  is let go, so nothing is held when it ends, and `forget()` covers whatever comes after. In the files, no: #100
  merged at 13:50:40 UTC and the two now conflict (finding 1).
- **Is an empty left place the right behaviour?** The queue row allowed it, so it is not a break of the brief. It
  is a product choice (below). As built it has one real hole (finding 2).

## Findings

### 1. Important, fixed in `da77e9a`: the branch no longer merged with `main`

UNIT: `packages/shell/src/features/start/start.ts`.
REQUIREMENT: the loop, step 9 (merge).
REASON: #100 merged as `2d3980a` after this branch was cut, and changed the line next to this change.
EVIDENCE: `git merge-tree --write-tree origin/main 9143a27` says "CONFLICT (content): Merge conflict in
packages/shell/src/features/start/start.ts". `main` has
`watchSideways(manifest.size, page.turnSideways !== false, page.pressToStart === true)`; this branch has
`createCapture(settings, actions)` on the next line.
EXPECTED: a branch that merges, with both lines kept.
FIX: merge `main` into the branch and keep both lines. Then run the shell line budget (the body's "5000 of 5000"
is from before #100 raised it to 5300), `top-bar.spec.ts` (its pad journey meets `forget()` for the first time) and
`inputs.spec.ts`. Files: `start.ts` only, by the merge.
RECHECK at `da77e9a`: `git diff origin/main da77e9a -- start.ts` is the one `createCapture(settings, actions)`
line; the three runs above pass. Closed.

### 2. Important: an arrow a button took and then left is nobody's, and the screen says it still moves

UNIT: `packages/shell/src/features/remap/remap.ts` (`bindKey`).
REQUIREMENT: the standing rules "Everything works with the keyboard alone" and the drunk-grandma test (nothing that
needs explaining); row 3-r's aim, a remap that does not break the stick.
REASON: the stick's place goes empty when a button takes its arrow, and stays empty when that button moves on.
EVIDENCE: Jump given ←, then Jump given J. Kept: `move: ["", ArrowRight, ArrowUp, ArrowDown]`, `jump: [KeyJ]`.
In play, ← held for 20 ticks: walks 0, jumps 0. The controls screen reads "Move: Arrows", "Jump: J"
(`c2-controls-jump-on-j.png`). Move cannot be given a key on that screen, so the only way back is "Put the controls
back", which also throws away the player's pad, mouse and tap choices.
EXPECTED: once no action has the arrow, it moves the square again.
FIX: in `bindKey`, after the new binding is made, each empty place of a stick takes back its own key from
`actions` (the controls file's keys for that stick) when no action of that player has that key. One more case in
`remap.test.ts` (Jump to ←, then to J: Move is `[←, →, ↑, ↓]`) and one more step in the journey. Files:
`remap.ts`, `remap.test.ts`, `inputs.spec.ts`. If the owner picks "refuse the key" (below), that replaces this fix.

### 3. Important: the two new journeys have no row on the feature map

UNIT: `docs/superpowers/features.md`.
REQUIREMENT: the feature map's own rule: "A new journey gets a row in the pull request that adds it."
REASON: `inputs.spec.ts` gains two journeys and the map gains none, so a later walk will not list them.
EVIDENCE: the diff does not touch `features.md`; neither test name is in it.
EXPECTED: one row each under "Playing through the shell", with the test names as written.
FIX: add the two rows. Files: `features.md` only.

### Nits (never block)

- `bindKey(..., actions: Action[] = [])`: with `actions` left out, the old fault comes back silently
  (`move: [→, ↑, ↓]`, seen with a probe). It has one caller. Make the argument required.
- `forget()` holds back every pad button that is down, not only the one the screen acted on: a trigger held while A
  presses "Resume" is dead until it is let go and pressed again (probe: button 7 held, A let go, nothing down). A
  button action on an axis (`axis:3:+`) is not held back at all. Both are rare; a line in the doc comment is enough.
- The body's "Shell line budget: 5000 of 5000" is stale after the merge of `main`: it reads 5227 of 5300.

### Pre-existing (queue it, build without asking)

1. **Enter held on a menu button is read as a game press when a game action is on Enter.** A menu button acts on
   Enter as it goes down, like the pad's A. Jump given Enter on the controls screen, then Enter held on "New game":
   16 jump ticks at the start of play. `forget()` keeps every held key on purpose (a held arrow must still walk), so
   this needs its own rule: the key that pressed the screen's button waits to be let go, like the pad button here.
   It was there before this change; this change neither made it nor fixes it.

## Product choice (for the owner, through the coordinator)

When a player gives a button an arrow that Move uses, what should happen?

- **As built:** the button takes the arrow and Move loses that way on the keyboard. Nothing tells the player. With
  finding 2 fixed, the arrow comes back when the button moves on.
- **Refuse it, in plain words** (recommended): "← moves you. Pick another key." Move cannot be given other keys on
  this screen, so taking one of its arrows can only ever remove a way to walk. Refusing keeps every game playable
  by keys and needs no explaining.
- **Swap:** Move's left takes the button's old key (Space). Rarely what anyone wants.

The row allowed the first two, so this does not block. If the owner picks "refuse", it is a small follow-up.

## Changed tests

`tests/lib/fixture.ts` exports `padHold` (was internal), named in the body. No test removed or loosened. The body's
red-first run was not repeated here; the old `bindKey` result was seen once, through the default-argument probe.
