# Split up the shell: nine parts, each with its own line budget

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to carry out the plan task by task.
> Steps use checkbox (`- [ ]`) syntax for tracking. Where superpowers and the repo's rules differ, the rules win.

This spec is a doc (lane 1) and merges on green once its plan audit passes. The build is one unit, one pull request,
lane 2 (`scripts/check-line-budgets.ts` is a check every package shares, and the unit changes an existing test).
Staged because it waits on an owner decision (below) and three pieces of work in flight rebase onto it. Spec and
plan: this plan session (Fable 5.2, medium). Plan audit: Opus 5.5, medium, a fresh thread. Builder and fixes: Opus
5.5, medium. The one review: Fable 5.2, medium. The owner's 2026-12-01 17:21 UTC rule covers the merges.

Sources: the owner's ask of 2026-12-02 15:39 UTC ("spit up the shell", read as "split up the shell"), given while
the card for the shell's line budget (6000 or 6200) was open; the coordinator's brief; `owner-rules.md`; `REVIEW.md`
(no lessons yet); `history.md`; the controls banner spec (`2026-12-02-controls-banner-design.md`, its D1); #106's
file list. Read at `main` 27b44e2, 2026-12-02T15:43Z. Graphify's index is at 44dce83 (13 hours behind), so every file
named here was also read at 27b44e2.

**Goal:** the shell stops being one lump with one number. It becomes nine named parts, each with its own line budget
and a one-way rule (a part uses only parts below it), so one full part never blocks a feature that lives in another.

**Architecture:** a modular monolith. The shell is already 28 feature folders with a tested layer order; what is one
lump is the budget and the flat list. One table, `packages/shell/tests/parts.ts`, groups the features into parts,
lowest first. The budget check counts the shell part by part from that table, and the architecture test proves each
part is a run of neighbours in the layer list, which is what makes "a part uses only parts below it" true. No file
under `packages/shell/src` moves or changes.

**Tech stack:** bun (the check and its tests). No new dependency.

## Open product decisions (the build waits only for this)

- **P1 is answered: "Yes go with parts" (owner, 2026-12-02 16:03 UTC).** Parts inside one package, with the 6950
  total the card named. What follows is the question as it was asked.
- **P1, how to split.** Asked as a card 2026-12-02, recommending **parts inside one package**, with the budgets in
  the table below (6950 lines in all, against the 6000 or 6200 the budget card offered for the whole shell). The
  other option is separate npm packages: new package names and publish setup (lane 3, on the owner's npm account),
  a build and a words file per package, and four more versions for every game to keep in step. If the owner picks
  packages, this plan is not built and a new spec is written.
- **The 6950 total needs the owner's own yes.** The owner answered the budget card "Keep 5300" at 2026-12-02 15:46
  UTC (`owner-rules.md`: the shell's budget stays at 5300, and #106 and the controls banner "land in the split
  shell"), which closed the banner spec's D1. Nine budgets that add up to 6950 are more than 5300 in all, so they
  are not covered by that answer. The P1 card names the 6950 in the "parts" option's own words; the owner picking
  that option is the yes to this table. Without that pick there is no build: no session reads silence, or "Keep
  5300", as leave to build it.

## Outcome

`bun scripts/check-line-budgets.ts` prints nine rows for the shell instead of one. A feature that grows the menus
is counted against the menus' part only. When a part fills up, the question is small and local ("the screens part
is full: raise it, or move a feature"), not "how big may the whole shell be". Games, the starter and the examples
see no change: one package, the same exports, the same files.

## The parts (lowest first; lines counted at 27b44e2)

| Part      | What it is                                                                                         | Features, in layer order                                                                                            | Lines now | Budget |
| --------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------- | ------ |
| `base`    | the ground every part stands on: file formats, words, events, settings                             | `formats`, `words`, `bus`, `settings`                                                                               | 691       | 800    |
| `look`    | the theme: colours, shapes, moves                                                                  | `theme`                                                                                                             | 483       | 550    |
| `page`    | the page around the game: the top bar, "Click to try", sound, graphics level, the browser's quirks | `graphics`, `page`, `sound`, `top-bar`, `press-to-start`                                                            | 483       | 550    |
| `input`   | which input does what: bindings, remapping, the gamepad reader                                     | `remap`                                                                                                             | 235       | 500    |
| `access`  | accessibility: presets, narration, tones, captions                                                 | `access`                                                                                                            | 339       | 450    |
| `screens` | what is drawn over the game from its files: screens, pop-ups, the HUD, on-screen controls          | `parts`, `loading`, `saves-screen`, `error`, `host`, `hud`, `touch-controls`, `frame-counter`, `startup`, `screens` | 1562      | 2150   |
| `flow`    | moving between screens, and the play session                                                       | `flow`, `next-episode`, `play`, `navigate`                                                                          | 617       | 750    |
| `debug`   | the `?debug` window                                                                                | `debug`                                                                                                             | 131       | 350    |
| `start`   | `startGame`, which puts the parts together (the composition root)                                  | `start`, and everything in `src` outside a feature folder (`index.ts`, `vite.ts`, `lib/`)                           | 726       | 850    |
|           |                                                                                                    | 28 features                                                                                                         | 5267      | 6950   |

The order was tried against `tests/lib/layers.ts` at 27b44e2: no import goes up. Each budget is the part's lines
after the work in flight (below), plus room for about one more feature of the size that part has seen.

## Acceptance criteria (the stop condition; each is a test or a measured number)

1. **Nine rows.** `bun scripts/check-line-budgets.ts` prints one row per part, named `shell/<part>`, with the
   budgets above, and no row for the shell as a whole. The other packages' rows are as they are today.
2. **A part over its budget fails by name.** One line over in a part exits 1 and names that part; the same lines in
   another part with room pass.
3. **No single number gates the shell.** Every part full at once (6950 lines) passes.
4. **Every line is counted once.** The shell's rows add up to what the old whole-shell count gives: a file in `src`
   outside any feature folder, and a feature folder no part lists, are counted in `start`.
5. **A part uses only parts below it.** The architecture test fails when the parts table and the layer list
   disagree in any way (a feature missing, twice, or out of order), shown once by breaking it on purpose.
6. **Nothing the player or a game author touches changes.** `git diff --quiet origin/main -- packages/shell/src
packages/shell/messages packages/shell/compiled packages/shell/package.json` exits 0 at the pull request's head.
7. **The measured rows** at the build's commit equal "Lines now" above (or differ only by what merged to `main`
   since 27b44e2, each named in the pull request body).
8. **The checks:** `pnpm lint`, `pnpm typecheck`, `pnpm test` and the budget check pass; CI's full run in the merge
   queue passes, journeys included.

## Boundaries

- Not built: separate packages (P1); moving feature folders into a folder per part (the table does the grouping,
  nothing a person or a game sees would differ, and a move would make every branch in flight rebase across
  renames; it stays possible later); a door file per part; breaking up `start/start.ts` (456 lines, the next thing
  to split when `start` nears its budget: its `begin()` is one long function).
- The rules files are not touched. `build` says the layer order is one list in `tests/architecture.test.ts`: it
  stays there, in the new order, and the parts table is checked against it.
- No CI workflow file changes: the `budgets` job runs the same command.
- A new feature folder is added to the layer list and to one part in the same pull request; the architecture test
  fails until both agree. A part that would pass its budget is the owner's call, asked as a card that names the
  part, never fixed by moving lines to a part with room that they do not belong to.
- Budget: about 1 hour of builder time. Overrun is twice that (Settings).

## Work in flight (how each rebases)

The build changes no file under `packages/shell/src`, so each of these takes `main` in with a clean merge, which
keeps its review (`release`).

| Work                                                                 | What it does after this merges                                                                                                                                                                                                             | Its parts after (lines)                                            |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| #106, menus hold to repeat (review passed, waits only on the budget) | merges `main`; its `budgets` job passes with no budget edit; then it merges as its lane allows                                                                                                                                             | `input` 311, `access` 358, `screens` 1611, `flow` 626, `start` 727 |
| CB-1, the controls banner (not started)                              | in its Task 1, instead of setting the shell's budget to D1: add `device` after `remap` in the layer list and in part `input`, and `controls-banner` after `startup` and before `screens` in the layer list and in part `screens` (`screens/List.svelte` imports `keyInput` from it, and it needs `View` from `host`). D1 is closed by "Keep 5300"; D2 is answered "Three slides" (15:47 UTC) | about `input` 386, `screens` 1936, `start` 742                     |
| Debug history and the `?touch` switch (being built)                  | merges `main`; no budget edit. A new feature folder, if it adds one, goes in the layer list and in a part                                                                                                                                  | `debug` has 219 lines of room                                      |

The budget cards are answered ("Keep 5300", 15:46 UTC): #106 and CB-1 wait on this unit, not on a number.

## Unit

| Unit | Repo, lane        | Waits on                              | Owns                                                                                                                                                            | Output                    | Check           |
| ---- | ----------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | --------------- |
| SP-1 | Framework, lane 2 | P1 answered "parts"; this spec merged | `packages/shell/tests/parts.ts` (new), `packages/shell/tests/architecture.test.ts`, `scripts/check-line-budgets.ts`, `tests/scripts/check-line-budgets.test.ts` | the shell counted by part | criteria 1 to 8 |

## Reaches (Graphify at 44dce83; each file also read at 27b44e2)

- `scripts/check-line-budgets.ts` `budgets`, `counts`: imported only by `tests/scripts/check-line-budgets.test.ts`;
  run by CI's `budgets` job (`.github/workflows/ci.yml` line 218) and named in `this-repo` and `REVIEW.md` ("Line
  budgets hold"). The command and its exit code keep their meaning.
- `tests/lib/layers.ts` `layerProblems`: called by the six packages' `tests/architecture.test.ts`. It is not changed.
- `packages/shell/tests/architecture.test.ts`: the layer list is reordered (same 28 names) and two tests are added.
  This is a change to an existing test, named in the pull request body with why (`build`).
- Readers of the shell's folders that see no change: `tests/no-content.test.ts`, `tests/dimension-names.test.ts`,
  `tests/feature-map.test.ts`, `knip.json`, `packages/shell/vite.config.ts`.
- Journeys and screens: none. No product file changes (criterion 6).

## Global constraints

- Names in full words (`part`, `features`, not `p`, `feats`); nothing here has a 2D and a 3D form.
- Patterns, named in the pull request: modular monolith with layered parts (architecture); the composition root is
  `start`; the parts table is the single source both checks read (data-driven).
- One command per Bash call; commits authored by McThayDT with a `Checked:` line; no retries of a test to get green.
- The budgets are exactly the table above; a builder who needs another number stops and says so.

## Review focus (what the criteria imply but would not exercise by themselves; each has its test in a task below)

1. A new feature folder that no part lists: counted (in `start`), and the architecture test names it (Task 1, Task 2).
2. A part's feature folder that does not exist under the root given (the planted roots of the budget tests, or a
   feature deleted later): counted as 0, nothing throws (Task 2).
3. A feature listed in two parts: the architecture test fails (Task 1).
4. Files the count skips today (`.css`, `.md`, `.d.ts` is counted as `.ts`): the same files are counted as before,
   since the same `lines` function is used (criterion 4's sum).
5. A run from another folder with a root argument (`bun scripts/check-line-budgets.ts /some/root`): the parts table
   is the repo's own, the lines are the root's (Task 2's planted roots are this case).

---

## Plan (SP-1)

Before Task 1: load `staged-path`, `build`, `this-repo`, `release`; read this spec, its plan audits and
`owner-rules.md`; ask Graphify for the reaches again at the commit built on and write them under `## Reaches` in the
body; keep the live-state file. `verify` is not run: nothing a person can see changes (criterion 6), and the body
says so.

### Task 1: the parts table and the one-way rule

**Files:** create `packages/shell/tests/parts.ts`; modify `packages/shell/tests/architecture.test.ts`.

**Produces:**

```ts
/** One part of the shell: a run of neighbouring features in the layer list, with its own line budget. */
export type Part = { name: string; budget: number; features: string[] };
/** The shell's parts, lowest first. A part uses only itself and the parts before it. */
export const parts: Part[];
```

with the nine rows of "The parts", names, budgets and features exactly as the table has them. Its comment says the
two rules under "Boundaries" (a new feature joins the layer list and one part; a full part is the owner's call),
and that `lib/` is counted in `start` although every part may use it (it holds two type files, 10 lines).

- [ ] In `architecture.test.ts`, move the list into `const layers` in the new order (the table's features, top to
      bottom) and keep the existing test over it, its title listing the new order. Add two failing tests:
      "shell: each part is a run of neighbours in the layer list, so a part uses only parts below it"
      (`expect(parts.flatMap((part) => part.features)).toEqual(layers)`), and "shell: every part has a name of its own,
      a budget over 0 and at least one feature" (names unique; every `budget > 0`; every `features.length > 0`).
- [ ] Run `bun test packages/shell/tests/architecture.test.ts`: the two new tests fail (no `parts.ts`); the
      reordered layer test passes.
- [ ] Write `parts.ts`. Run: all three pass.
- [ ] Show each can fail, then put it back: in `layers`, put `access` before `remap` (the layer test names
      `access/presets.ts`); in `parts.ts`, list `hud` in `flow` as well (the neighbours test fails); move `debug` above
      `start` in `parts.ts` only (it fails). Say the three results in the commit body.
- [ ] `pnpm lint` and `pnpm typecheck` pass. Commit.

### Task 2: the budget check counts the shell by part

**Files:** modify `scripts/check-line-budgets.ts`, `tests/scripts/check-line-budgets.test.ts`.

**Consumes:** `parts`, `Part` from `packages/shell/tests/parts.ts`.

**Produces:**

```ts
/** Folder (under `packages/`) to its line budget, for a package counted whole. The shell is not here. */
export const budgets: Record<string, number>;
/** Folder (under `packages/`) to its parts, for a package counted part by part. */
export const parted: Record<string, Part[]>; // { shell: parts }
/** Unchanged signature. Whole packages first, as today, then one row per part named `<package>/<part>`. */
export function counts(
  root: string,
): { name: string; lines: number; budget: number }[];
```

A part's lines are the sum of `lines(packages/<package>/src/features/<feature>)` over its features. The last part's
lines are instead what is left: `lines(packages/<package>/src)` less the parts before it, so every counted file is
in exactly one row. The printing and the exit code are as they are; the name column is already wide enough.

- [ ] Change the test file's `plant` so one root can take several plantings (`plant(lines, sub, root?)`, returning
      the root). Write the failing tests:
  - "a shell part at its budget passes and one line more fails, by its name": 550 lines in
    `shell/src/features/theme` is `[]`; 551 is `['shell/look']`.
  - "a full part does not block its neighbour": 550 in `shell/src/features/theme` and 500 in
    `shell/src/features/remap`, one root, is `[]`.
  - "every part full at once passes: no one number gates the shell": for each part, its budget planted in its first
    feature folder, one root, is `[]`; and `budgets.shell` is `undefined`.
  - "what is in no part is counted in the last part": 851 lines in `shell/src/lib` is `['shell/start']`; 851 in
    `shell/src/features/brand-new` is `['shell/start']`.
  - "the shell's rows add up to the whole": with 10 lines in `theme`, 5 in `lib` and 7 in `features/brand-new`, the
    `shell/` rows sum to 22.
  - "the shell has nine rows, in the table's order": the names are `shell/base`, `shell/look`, `shell/page`,
    `shell/input`, `shell/access`, `shell/screens`, `shell/flow`, `shell/debug`, `shell/start`.
- [ ] Run `bun test tests/scripts/check-line-budgets.test.ts`: the new tests fail (`shell` is one row); the four
      old tests pass.
- [ ] Implement: take `shell` out of `budgets`, add `parted`, extend `counts`. Update the file's opening comment
      (the shell's budgets are the table in this spec). Run: all pass, "the real repo is under every budget" included.
- [ ] Run `bun scripts/check-line-budgets.ts` and compare its nine shell rows with "Lines now" (criterion 7). Run
      it once more with one budget in `parts.ts` set under its lines: it exits 1 and names that part; put it back.
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm knip` pass (CI runs knip). Commit.

### Task 3: the pull request

- [ ] Run criterion 6's `git diff --quiet` command; it exits 0.
- [ ] Open the draft pull request: `## Lane` (2), the criteria ticked against their tests, `## Reaches`, the
      patterns, the existing test changed and why (`architecture.test.ts`: same 28 names, new order, so parts are
      neighbours), the printed rows, and what was not run (`verify` and the journeys locally: no product file changes;
      CI runs every journey in the merge queue). Delete the live-state file, then ask for the one review.
- [ ] After the merge, tell the coordinator, so #106 takes `main` in and CB-1 starts from the row above.

## Self-review

- Coverage: the owner's ask is the Outcome and criteria 1 to 5; "behaviour-preserving, all journeys green" is
  criteria 6 and 8; the coordinator's two questions are "Unit" (lane 2: no CI workflow or rules file changes) and
  "Work in flight".
- Types: `Part`, `parts`, `budgets`, `parted`, `counts` are each defined once and used under the same name.
- Known guesses the auditor should test: that the three pieces in flight add no file the new tests would reject
  (#106's file list was read: it adds `remap/repeat.ts`, inside an existing feature); that #106's and CB-1's line
  counts per part are close to the table's (from #106's additions less deletions per file, and CB-1's "Files"
  table); and that importing a file under `packages/shell/tests/` from a root script passes lint and knip (knip's
  root workspace lists `scripts/*.ts` as entries and the shell workspace lists `tests/**/*.ts` as project files).
