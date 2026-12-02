# FI-1b implementation audit, round 1

- Current task: review of pull request #91 (FI-1b of `docs/superpowers/specs/2026-12-02-full-integration-design.md`), lane 2.
- Last commit examined: `1643e8e` (the review began at `b103cc1`; the builder pushed `1643e8e` during it).
- Next step: the builder fixes the 2 Important findings; this reviewer rechecks only the fix diff.
- Open decisions: none.

**Verdict: `1643e8e` FAIL: 2 important.** Reviewer: Fable 5.2, medium. Written 2026-12-02 08:05 UTC.

## What ran

| Check | Commit | Result |
| --- | --- | --- |
| `pnpm test` | `b103cc1` | 514 pass, 0 fail |
| `pnpm lint`, `pnpm build` | `b103cc1` | pass |
| `pnpm knip` | `b103cc1` | fail, 53 unused exports in `theme/classes.ts` (fixed at `1643e8e`) |
| Browser tests, small phone | `b103cc1` | 141 pass, 1 fail (`smooth.spec.ts:17`), 14 skipped (fixed at `1643e8e`) |
| CI | `b103cc1` | `lint`, `browser 1 of 6` and `gate` failed; shards 2 to 6 cancelled |
| CI | `1643e8e` | every job green: lint, test, typecheck, build, budgets, browser 1 to 6, gate, preview, rules, plan |
| Fix diff `b103cc1..1643e8e` | `1643e8e` | read in full: 5 files, tests and `knip.json` only, plus `growing` made private |
| `automata check` probe, words by area | `b103cc1` | fails, finding 1 (the file is unchanged at `1643e8e`) |
| Pixel comparison with `main` (`2266b28`), 222 shots | `b103cc1` | see "The C18 claim" |
| Live preview walk, 7 profiles, 89 shots | `b103cc1` | see "Live preview" |

Not run: the full browser matrix locally (CI ran it at `1643e8e`); a real phone or tablet (browser profiles only, so real
devices are assumed to pass, not tested). The local runs were not repeated at `1643e8e`, because its diff touches no
product code that the earlier runs judged, and CI ran everything there.

Graphify's index is at `44dce83`, older than this branch, so callers were read from Graphify and then from the diff.
`run` has one caller (`packages/2d/tests/features/run/page.ts`, updated). The callers of `flow/flow.ts` and of the old
`screens/moves.ts` are all in the diff. `builtTemplate` and `smooth.spec.ts` were missing from `## Reaches` at
`b103cc1` and are named in the body at `1643e8e`.

All 6 commits are authored by McThayDT. The body's last line is "Requested by **McThayDT**".

## Findings

### 1. `automata check` refuses words that are split only by area

- UNIT: `packages/tools/src/features/check/words.ts`
- TAG: Important
- REQUIREMENT: spec I4 (words may be kept by area) and C9 (the check and the build agree on a game's words).
- REASON: a game whose words live only in area folders builds, but `automata check` says its words are missing.
- EVIDENCE: the starter with languages `en` and `es`, and only `messages/menus/{en,es}.json` and
  `messages/level-1/{en,es}.json`: `automata check` exits 1 with `messages/en.json, line 1: The words for "en" are
  missing or are not plain JSON.` and the same for `es`. `words.ts:92` always puts the root area `''` in the list when
  `messages/` exists. `words.ts:143` runs the named-word check only when the root file exists, so with area-only words
  a screen that names an unwritten word is not reported either. The shell's plugin test builds the same layout.
- EXPECTED: the same layout passes `automata check`, and a screen naming a word no area holds is reported.
- FIX: in `packages/tools/src/features/check/words.ts`, require the root file only when no area holds that language,
  and check named words against all areas together. Add both cases to
  `packages/tools/tests/features/check/start.test.ts`. No other file.

### 2. New names are abbreviations

- UNIT: `packages/shell/src/features/theme/classes.ts`, `packages/shell/src/features/theme/moves.ts`,
  `packages/tools/src/features/check/start.ts`
- TAG: Important
- REQUIREMENT: owner rule of 2026-12-02 04:55 UTC, full words in names, which this build was briefed with.
- REASON: names declared new in this pull request are single letters or abbreviations.
- EVIDENCE: `classes.ts:71` `export const sw` (a new exported name; on `main` it was a CSS class). `moves.ts:39-41`
  `motionOf` returns `{ mo }`, used at lines 56 to 162. `start.ts:43-48` `(f) => f.kind`.
- EXPECTED: full words, for example `switchRow`, `motion` and `file`.
- FIX: rename those three in those three files and in the parts that read `ui.sw`. The CSS variable `--mo` and the
  `f` already in `words.ts` were on `main` and are not part of this fix.

### 3. Fixed during the review: knip and the smooth test

- UNIT: `knip.json`, `packages/tools/tests/lib/built-game.ts`
- TAG: Important at `b103cc1`, fixed at `1643e8e`
- REASON: CI was red at `b103cc1`. knip does not read Svelte markup and called all 53 classes unused; `builtTemplate`
  bundled the starter with rolldown, which cannot read the shell the starter now imports.
- EVIDENCE OF THE FIX: CI is green at `1643e8e`. The new test `every look in theme/classes.ts is used by a part` keeps
  the check knip no longer makes, and it fails by itself (it found `growing`). `builtTemplate` now builds with Vite and
  `automata()`, as a game's own build does.

### Nits

- `packages/shell/src/features/theme/shape.ts:22`: `in-focus-visible` matches any focused ancestor, where `main` used
  `:focus-visible > .shape .ring`. Measured on the preview: exactly 1 ring shows on key focus, so nothing is wrong today.
- `packages/tools/src/features/check/start.ts`: `playProblems` repeats the shell's `plays` rule from `flow/flow.ts`.
- `packages/tools/tests/lib/built-game.ts` now imports a test helper from `packages/shell/tests/lib/`. A shared place
  under the root `tests/lib/` would be cleaner.
- Single letters in new tests (`p`, `m`, `a`, `k`).
- The body says "up to 7.9%" and "111 shots". I measured up to 14.911% over 222 shots (below). The conclusion holds.

### Pre-existing

- The `?debug` window opens unfolded, 420 by 420, at the top-left. It covers the Stars number, and on a phone it takes
  the taps meant for the stage. It is not a slim bar and was not seen to drag. The owner's rule (04:43 UTC) is not met
  yet. It is queued as N13 and is not FI-1b's scope.

## Owner rules

- Entities in Koota, the rest in Nano Stores, and systems grouped Bevy-style: FI-1a's work, not touched here.
- Screen moves on anime.js: met. The live preview showed 2 or 3 moves running while a card came in and 0 CSS
  animations or transitions at all 89 looks.
- Screens on Tailwind: met. The shell's own CSS gives no look to a class a part uses (test), and the classes are in
  `theme/classes.ts`.
- Patterns are named: met, in the body and in code comments (Strategy for Less motion, for one).
- Full words: finding 2.
- Debug window folded and draggable: not yet, see Pre-existing.

## The C18 claim

The builder's claim: the shots differ from `main` because `main`'s finished fill-both CSS animations keep a layer, and
`main` with those frozen matches this build exactly. **The cause is verified.** The numbers in the body are low.

- 222 shots: 18 or 19 screens, 4 sizes (360 by 640, 640 by 360, 810 by 1080, 1280 by 720), 3 levels (default, More
  contrast, biggest text), `main` at `2266b28` against `b103cc1`.
- `main` as it is against this build: 184 of 222 differ. Worst by size: sideways phone 14.911% (Next episode, biggest
  text), tablet 3.198%, computer 2.947%, small phone 0.715%.
- `main` with every finished CSS animation cancelled against this build: 207 identical. The other 15 are splash and
  pop-up shots, taken while anime.js's logo move still ran (`document.getAnimations()` does not list it). Reshot after
  900 ms: 42 of 42 identical. So 0.000% on all 222.
- The literal 0.1% of C18 against unmodified `main` is not met, and cannot be while `main` keeps that layer. The repo
  has no `tests/golden/` pictures and no `## Approved screens` heading yet, so no approved picture moved.

## Live preview

Walked https://pr-91-automata-framework-preview.ruken-beta.workers.dev at `b103cc1`, 07:58 to 08:00 UTC, on a sideways
phone, an upright phone, a tablet and a computer, and again with `?debug`. Looks apart, as `visual-check` asks:

| Profile | Time at 0.5 s | Time at 3.5 s | Tick at each |
| --- | --- | --- | --- |
| Phone | 6 | 3 | 37, 221 |
| Phone, `?debug` | 6 | 3 | 45, 234 |
| Phone, upright | 6 | 3 | 35, 218 |
| Tablet | 6 | 3 | 37, 222 |
| Tablet, `?debug` | 6 | 3 | 46, 239 |
| Computer | 6 | 3 | 39, 226 |
| Computer, `?debug` | 6 | 2 | 53, 252 |

Stars read 0 at both looks, which is right: nothing was collected. Pause held its tick for 3 seconds. A hovered button
read `matrix(1.015, …)`, a pressed one `matrix(0.97, …)`, and `none` after the mouse left. No console errors.

The pictures are on one page for viewing: https://claude.ai/artifact/DGkcpaCYwDBEw51QfyJ3Wu
