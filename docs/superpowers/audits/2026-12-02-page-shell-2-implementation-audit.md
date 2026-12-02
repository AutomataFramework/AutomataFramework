# Implementation audit: Stage 1b part B, the page around the game (#68), cycle 2 (recheck of the fixes)

- Current task: recheck of #68 at fdf7269, lane 2, cycle 2; only the fix diff 6b4f545..fdf7269 and the merges of `main`.
- Last commit examined: fdf7269 (`main` at 9910f91). Time: 2026-12-02T01:58:32Z.
- Next step: the builder merges `main` (9910f91, after #67) and messages this reviewer, who reads only that merge.
- Open decisions: none new. Finding 3's choice was made by the coordinator, not the owner; said once, below.

**fdf7269 FAIL: 1 important**

Every fix asked for in cycle 1 is confirmed, and CI is green on fdf7269. The one finding left is new since the fixes
were pushed: #67 merged into `main` and the branch conflicts with it again, so it cannot merge as it stands.

## What ran, at fdf7269, in a cloud container (Node 22.23.5, not the Node 24 `engines` asks for)

| Check | Result |
| --- | --- |
| `pnpm lint` | pass (325 files) |
| `pnpm knip` | clean (2 configuration hints only) |
| `pnpm typecheck` | pass (230 files, 17 Svelte files, 0 errors) |
| `bun test --isolate` | 393 pass, 0 fail, 70 files |
| `pnpm build` | pass; `dist/index.js` 234.27 kB (57.37 kB gzip), `build-*.js` 237.42 kB, `loader-*.js` 1,432.77 kB |
| Shell journeys and core `audio`, `small-phone` and `computer` | 98 pass, 6 skipped by profile, 0 fail (7.4 min), run once |
| CI on fdf7269 | every check run green: lint, typecheck, test, build, budgets, rules, plan, preview, browser 1 to 6 of 6 |
| WebKit (tablet, phone) | not run here (no WebKit); green in CI's browser pieces on fdf7269 |
| Driven by hand in Chromium, phone, tablet and computer sizes | findings 2 to 6 below |

## The cycle 1 findings

1. **Merge with `main`: fixed for d67b5e1, broken again by 9910f91.** See the finding below.
2. **A pad can press a pop-up: fixed.** With the stand-in pad and with arrow keys alone, focus goes New game,
   Settings, then "Get it now", with the focus ring shown. A journey now presses "Get it now" by pad alone.
3. **Graphics: fixed by hiding.** The row has a `when: 'sharp-screen'` and is off the test game. Note for the owner:
   the body says this was the coordinator's call. On a sharp screen where it does show, Medium and High still draw the
   same picture at ratio 2 (cycle 1 evidence); not blocking while no game shows the row.
4. **Looping music stacks: fixed.** Three new games in one visit: `played()` read 1, 1, 1. Unit test and journey added.
5. **First screens stack: fixed.** Phone and tablet: the sideways prompt alone, then the language screen alone, then
   the flashing-lights dialog with nothing drawn behind it; the no-graphics-card note only after the start. Dialog by
   keys and Escape still hold.
6. **Licence: fixed.** `packages/shell/THIRD_PARTY_NOTICES.md` holds both MIT texts and is in `files`; both debug
   chunks begin with a banner naming it; `build.test.ts` checks the file is there.

The two CI failures on the earlier head: knip is clean here and in CI's `rules`; the iPad note journey passes in CI's
browser pieces. The debug library is still not downloaded or preloaded without `?debug`, from source and against `dist/`.

## Finding

### 1. The branch conflicts with `main` again (after #67), so it cannot merge

- UNIT: `packages/shell/messages/en.json`, `es.json`, `packages/shell/compiled/messages/*` (6 files),
  `packages/shell/src/features/formats/formats.ts`, `packages/shell/tests/architecture.test.ts`,
  `packages/core/tests/architecture.test.ts`.
- TAG: Important.
- REQUIREMENT: criterion 13; `release` (green CI on the head that merges).
- REASON: #67 (episodes and editions) merged at 9910f91 after fdf7269 was pushed, and touches the same files.
- EVIDENCE: `gh api repos/.../pulls/68` gives `mergeable: false, mergeable_state: dirty`; `git merge-tree origin/main
  fdf7269` names those 11 files.
- EXPECTED: `main` merged in, CI green on the new head.
- FIX: merge `main` (no rebase). Keep both sides' messages and format steps, build the compiled messages again rather
  than merging them by hand, and keep both sides' architecture rules. The recheck reads only this merge.

## Nits (none blocks)

- N1, N2, N4, N8, N9 from cycle 1 are still open. N3 is a known limit of the cloud proxy. N7 is fixed. N5 is partly
  covered by the new pad journey.
- N6 again: the body gives `dist/index.js` as 233.19 kB; measured at fdf7269 it is 234.27 kB.
- N10. A game's own minifier drops the banner from the debug chunks in a built game. The notices file still ships in
  the npm package, which is what the licence asks of this package; a game that ships the chunks carries them on.

### Tests changed, read first

The fixture's `still()` now waits for the shell's own animations before a tap, and criterion 10's journey expects the
note only in software drawing and after the start. Both match the fixes; neither hides a break.
