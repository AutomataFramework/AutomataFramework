- Current task: plan audit 1 of the shell split spec (`specs/2026-12-02-shell-parts-design.md`) at 4de079f.
- Last commit: this audit file, on `claude/project-thread-h41sb3` (from `main` 2a65fec).
- Next step: the plan thread "Split up the shell" fixes the two Important findings; this auditor rechecks the fix.
- Open decisions: owner card P1 (parts inside one package, recommended; or separate npm packages) is still open.

# 4de079f FAIL: 2 important

Plan audit, cycle 1. Auditor: Opus 5.5, medium, fresh thread. Spec read at 4de079f (branch
`claude/project-thread-nxarzy`), measured against `main` 2a65fec (27b44e2 plus #108, which touches only
`packages/shell/tests/journeys/page.spec.ts` and docs), #106 at e8c1123, #111 at 9fabce1, and the controls banner
spec on `main` and on `claude/project-thread-z3fuv5` (15:48 UTC). Graphify index at 44dce83 (13 h behind), so every
file below was also read at the commits named. Audit written 2026-12-02T15:49Z.

Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the
spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or
incomplete integrations. Do your best work.

## What was checked, and how

| Claim in the spec                                                            | Check                                                                                                       | Result                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The new layer order (the parts' features top to bottom) has no upward import | `layerProblems(packages/shell/src, newOrder)` from `tests/lib/layers.ts`, run with bun at 4de079f           | `[]`, 28 names, 28 unique, every folder under `src/features` listed                                                                                                                                                                                        |
| "Lines now" per part                                                         | the budget script's own `lines()` per part, `start` as what is left, at 4de079f                             | base 691, look 483, page 483, input 235, access 339, screens 1562, flow 617, debug 131, start 726 (lib 10, `features/start` 705, entries 11); whole 5267. All equal the table                                                                              |
| #106 fits with no budget edit, and merges `main` cleanly                     | same script on a worktree of #106 (e8c1123); `git diff --stat origin/main...#106`                           | input 311, access 358, screens 1611, flow 626, start 727, whole 5421: all equal the spec's row and all under their parts. #106 touches neither `scripts/check-line-budgets.ts` nor `architecture.test.ts`, so taking `main` in is clean and keeps its PASS |
| #111 (the other open shell-adjacent PR) is unaffected                        | `gh api .../pulls/111/files`                                                                                | only `packages/core/src`, a shell journey and docs; no shell `src`, no budget or architecture file                                                                                                                                                         |
| Reaches of `scripts/check-line-budgets.ts`                                   | Graphify `file_neighbors`                                                                                   | only `tests/scripts/check-line-budgets.test.ts`; plus CI `budgets` job (`ci.yml` 218, read)                                                                                                                                                                |
| Reaches of `layerProblems`                                                   | Graphify `callers`                                                                                          | the six packages' `architecture.test.ts`, as the spec says; `layers.ts` is not changed                                                                                                                                                                     |
| Behaviour preserved                                                          | criterion 6 (`git diff --quiet` on shell `src`, `messages`, `compiled`, `package.json`) and the "Owns" list | sound: no product file is in the unit, and the diff check is a program                                                                                                                                                                                     |
| `budgets` job still runs                                                     | `ci.yml` 41-59, 208-218                                                                                     | runs `bun scripts/check-line-budgets.ts` when the file exists and the change is not docs-only; same command, same exit code                                                                                                                                |
| The debug history and `?touch` work                                          | `git ls-remote`, thread list                                                                                | no branch pushed yet: **not checked**. The spec's "debug has 219 lines of room" is right at 4de079f                                                                                                                                                        |

## Findings

### 1. Important: the owner's 15:46 UTC "Keep 5300" answer is not in the spec, and 6950 reads as a raise of it

- UNIT: spec, "Open product decisions" and "Work in flight" (the line "The two open budget cards ... are closed by P1's
  answer").
- REQUIREMENT: CLAUDE.md "An owner's decision is not reopened; new facts are said once"; the spec must match
  `owner-rules.md`.
- REASON: the spec (read at 27b44e2, 15:43Z) says D1 is still open and that "parts" closes it. Since then the owner
  answered the budget card "Keep 5300" (15:46 UTC; `owner-rules.md` on `claude/project-thread-z3fuv5`: "The shell's
  line budget stays at 5300; the menu fixes (#106) and the controls banner land in the split shell"). The plan's
  nine budgets sum to 6950, and #106 alone takes the shell to 5421, so read literally the two answers disagree. The P1
  card does name "6950 lines in all", so a "parts" answer would settle it, but the spec does not say so.
- EVIDENCE: spec lines 31-36 and 106; `git diff origin/main origin/claude/project-thread-z3fuv5 --
docs/superpowers/owner-rules.md` (three new lines, 15:39, 15:46, 15:47 UTC); the P1 card text in the plan thread.
- EXPECTED: the spec cites the 15:46 answer and states plainly how the parts' 6950 relates to it: "5300 was the cap on
  the shell as one lump; the split replaces it with nine part caps totalling 6950, which the P1 card names, so the
  owner's 'parts' answer is the yes to that total". If the owner's answer to P1 is anything else, or the owner meant
  the parts to sum to 5300, the build does not start (that is a new spec, not a builder's call). D1 is described as
  answered, not as closed by P1.
- FIX: spec text only (`docs/superpowers/specs/2026-12-02-shell-parts-design.md`, "Open product decisions", "Work in
  flight" last line, Self-review). No code, no budget number changes.

### 2. Important: the CB-1 instruction puts `controls-banner` above `screens`, but `screens` will import it

- UNIT: spec, "Work in flight", the CB-1 row ("`controls-banner` after `screens` in the layer list and in part
  `screens`").
- REQUIREMENT: the coordinator's brief (the plan must really unblock CB-1) and the layer rule in `build` (a feature
  imports only from features below it).
- REASON: the controls banner spec's Task 4 has `screens/List.svelte` "take a stick's key text from the helper below"
  (`keyInput` in `controls-banner/hints.ts`), so `screens` imports `controls-banner`. With `controls-banner` placed
  after `screens`, `layerProblems` flags `List.svelte` and CB-1's architecture test fails. Also, `hints.ts` takes
  `View`, which lives in `host/host.ts` (line 87), so `controls-banner` must sit above `host`.
- EVIDENCE: `docs/superpowers/specs/2026-12-02-controls-banner-design.md` lines 325-327 (Task 4 files) and 334-346
  (`keyInput`, `placeOf(view: View ...)`); `grep "export type View" packages/shell/src` gives `host/host.ts:87`;
  `layerProblems` treats any `from '../x'` text, type imports included, as a use.
- EXPECTED: CB-1 adds `controls-banner` inside part `screens` **before** `screens` (after `startup`, so above `host`,
  `touch-controls` and the rest it reads), and the row says why. `device` after `remap` in part `input` is right:
  `touch-controls`, `navigate` and `start` use it from above, and `remap/capture.ts` only receives an `ignore`
  function, it does not import `device`. The row also notes that the banner may not import `navigate` (part `flow`,
  above `screens`); `navigator.view` comes in as a value, its type from `host`. Line counts per part are unchanged
  (both folders were already in `screens` and `input`).
- FIX: spec text only, the CB-1 row of "Work in flight".

### 3. Nit: `lib/` is counted in `start`, the top part, though every part may use it

- UNIT: spec, "The parts" (`start` row) and Goal ("a part uses only parts below it").
- REASON: `layerProblems` lets every feature import `lib/`; counting it in `start` makes the one-way sentence untrue
  for 10 lines. Counting is fine (criterion 4 needs every line once); only the wording is off.
- EXPECTED: `parts.ts`'s comment says `lib/` and the entry files are shared ground under every part, counted in
  `start` only so every line is counted once.
- FIX: the comment in `packages/shell/tests/parts.ts` and the `start` row's wording.

### 4. Nit: the plan never runs `pnpm knip`, which CI runs and which the spec itself names as a guess

- UNIT: Task 2 and criterion 8.
- REASON: `scripts/check-line-budgets.ts` (root workspace) importing `packages/shell/tests/parts.ts` (shell
  workspace) is the self-review's third guess, but no step runs knip; CI's `lint` job does (`ci.yml` line 93).
- EXPECTED: Task 2's last step runs `pnpm knip` with `pnpm lint`, `pnpm typecheck`, `pnpm test`.
- FIX: one line in Task 2 and criterion 8.

## Not findings (checked and sound)

- The new order moves `theme` above `words`, `bus`, `settings`, and `flow` from under `error`, `host`, `hud`, `play`
  to above `screens`; both hold today (run above).
- Criterion 2 to 5's tests can each fail by themselves (planted roots; three deliberate breaks in Task 1).
- Review focus 2 (a missing feature folder counts as 0) is true of the existing `lines()` (`existsSync` guard).
- No CI workflow, rules file or product file is in the unit: lane 2 is right.
- P1 is still open and recommended "parts inside one package"; per the brief this audit notes it and does not block
  on it.
