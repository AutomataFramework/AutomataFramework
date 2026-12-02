Task: lane 2 review of Framework PR #61 (the shell's splash moves on anime.js instead of GSAP), round 1.
Commit: 0e3072d (reviewed 2026-12-02 00:08 UTC).
Next: the builder thread merges once CI's `browser` check is green; nothing to fix.
Open decisions: none.

# Verdict: 0e3072d PASS

Reviewer: Fable 5.2, medium. `REVIEW.md` and the feature map were read from `main` (7c74fdd).

## What ran (cloud container, Node 22.23.5, Bun 1.4.4, at 0e3072d)

- `pnpm install --frozen-lockfile`: lockfile up to date. Node here is 22, the repo asks for 24 (a warning only).
- `pnpm lint`: clean, 287 files formatted. `pnpm typecheck`: no type errors in 199 files, svelte-check 0 errors.
- `pnpm test`: 344 pass, 0 fail, 56 files. This includes `build.test.ts` and the new `moves.test.ts`.
- Playwright, every shell journey on small-phone (Chromium): 49 pass, 1 skipped (the keys-only test, skipped on a
  touch profile by design). `moves.spec.ts` 3 pass, `look.spec.ts` 21 pass, `shell.spec.ts` and `files.spec.ts` pass.
- Not run here: the tablet and phone-webkit profiles (no WebKit in the container; CI runs them).
- CI on 0e3072d: test, budgets, typecheck, build, lint, rules, plan, private-names and commit-authors green;
  `browser` still running when read.
- Exploratory, not committed: a journey that presses a key while the logo is mid-move (opacity 0.915, inline
  `transform: scale(0.9932)`). The menu opened, the splash was gone and the page threw nothing, so `destroy` reverting
  a running move is safe.

## Criteria

1. No `gsap` import or dependency left: a search of the tree finds `gsap` only in `build.test.ts` (the refusals) and
   in the merged stack-move spec, which is history. `packages/shell/package.json` and the lockfile have `animejs` 4.5.0
   and no `gsap`. `build.test.ts` passes. Holds.
2. Theme eases mean the same: `moves.test.ts` passes (4 tests). The shell only ever sets `--ease-logo` to `steps(5)`
   or `cubic-bezier(.2,1.5,.35,1)` (`theme/css.ts:22`), and both forms are read. Holds.
3. The splash moves as before: `moves.spec.ts` passes with no assertion changed (only its first comment line), and
   `look.spec.ts` passes unchanged. The logo has no CSS transform of its own (`splash-hud.css:17`), so anime.js's
   inline `scale` hides nothing, and the move ends with no inline style. Holds.
4. Size measured again with my own script (Vite 8.4.0 library build of `moves.ts` alone, library inlined, minified,
   gzip level 9, brotli default):

   | | minified | gzip | brotli |
   |---|---|---|---|
   | main 7c74fdd (GSAP 3.15.1 + CustomEase) | 102,010 B | 34,049 B | 30,216 B |
   | 0e3072d (anime.js 4.5.0) | 43,016 B | 14,297 B | 12,800 B |

   Minus 58% on each, within 0.2% of the body's numbers (34,013 B to 14,284 B gzip). Holds.
5. lint, typecheck and unit tests pass. Holds.

## Reaches

Graphify's index is at 1899fb5, before Stage 1a added `moves.ts`: it answers "not indexed" for the file and
"unresolved symbol" for `enter`, as the body says. From the code at 0e3072d: `enter` is imported only by
`Screen.svelte` (lines 4, 56, 65); `easeOf`, newly exported, is used by `moves.ts` and `moves.test.ts`;
`vite.config.ts`'s `external` is read by `build.test.ts`. No caller is missing from `## Reaches`.

## Feature map

"The splash logo grows in, only fades at Less motion 1, and stays still at 2" still points at `moves.spec.ts`, and
its named test is there and passes. No journey was added or removed.

## Standing rules and identity

- Both commits are authored by McThayDT with a `Checked:` line and no co-author or session trailer.
- The body ends with "Requested by **McThayDT**". The live-state file is deleted (0e3072d).
- anime.js 4.5.0 is MIT (`node_modules/animejs/package.json`), so the shell stays MIT with no second licence.
- The version note is right: npm shows 5.0.0 published 2026-12-01 16:30 UTC and 4.5.0 on 2026-06-22.
- Lane 2 is right: `packages/shell/`, and a `this-repo` edit that takes the lane of the code it describes. No hook,
  workflow or golden change. Tests changed on purpose are named in the body and were read first.

## Design-pattern fit

- `easeOf` is named an Adapter and is one: it turns the theme's CSS easing into the library's easing function, so
  themes never learn which library runs the move. It is pure and tested by itself.
- `enter` is the one seam to the library (a small Facade as a Svelte action). `Screen.svelte` did not change, which
  is the proof: a library swap touched one source file. No pattern from Game Programming Patterns is called for by two
  one-shot splash moves; adding one would be building ahead of its user.

## Findings

UNIT: packages/shell/src/features/screens/moves.ts, `easeOf`
TAG: Nit
REASON: `Number('')` is 0, so a curve with an empty part (`cubic-bezier(.2,,.3,1)`) is read as a curve with a 0 in
it and not as "unreadable, even pace". The shell never writes such a value.
EXPECTED: an empty part falls back to `linear()`.
FIX: when `moves.ts` is next touched, treat an empty part as unreadable and add the case to `moves.test.ts`.

UNIT: playwright.config.ts
TAG: Pre-existing
REASON: `moves.spec.ts` runs only on the small-phone Chromium profile, so no test runs the splash move in WebKit, the
engine of the owner's iPad. It was so with GSAP too. The body marks the iPad "assumed to pass, not tested".
EXPECTED: the move is proven in WebKit as well.
FIX: add `moves` to the `phone-webkit` profile's `testMatch`; touch only `playwright.config.ts`.

No Important finding.

## Recheck

2026-12-02 00:46 UTC: 104b52d PASS. Read 0e3072d..104b52d: one queue row (77ce8ac, `docs/superpowers/queue.md` only) and two merges of `main` (1c0c3d8, 104b52d) whose conflicts were only in `docs/superpowers/queue.md` and
`docs/superpowers/owner-rules.md`, each resolved by keeping both sides. Outside `docs/superpowers/`, the diff against `main` at 104b52d (from ae83485) is
byte-identical to the diff reviewed at 0e3072d (from 7c74fdd): no code, test or config changed. No new finding.
