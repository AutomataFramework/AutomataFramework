# Carry forward (AutomataFramework)

What the new setup needs from the old one, written when the old workflow was cleared on 2026-11-29 (Stage 0 of
the roadmap). Everything else from the old workflow is in this folder, or in git: the old rules, skills, hooks and
workflows are at `d17daef` (`git show d17daef:CLAUDE.md`, `git show d17daef:.github/workflows/ci.yml`, and so on).

## Standing permissions

- Merging (the owner, decision card 2026-11-27 04:32 UTC, confirmed in the project thread 2026-11-27 13:14 UTC):
  sessions may merge any pull request in Framework, Examples, Editors and Site, lane 3 included, once its required
  reviews pass and CI is green, and report after. Not covered: product choices, money, new accounts, releases and
  tags, credentials, and running fork code on RunPod pods.

## Decisions still in force

- `@automataframework/art` is GPL-3.0-or-later (it copies unfake.js 1.4.0, which includes `imagequant`); every other
  package is MIT. Owner, 2026-11-27 14:22 UTC, PR #15.
- The shell's fonts come from `@fontsource-variable/bricolage-grotesque` 5.3.0 and `@fontsource-variable/figtree`
  5.3.0, as `devDependencies` of `/shell`. Owner, 2026-11-27 15:26 UTC.
- `/shell` keeps `typescript` 6.0.3 and `vite` 8.4.0 as `devDependencies` for the Svelte tools only; remove them once
  the Svelte tools load TypeScript 7. Owner, 2026-11-27 16:47 UTC, PR #22.

## Budgets

- None of this repo's own. Its CI ran on GitHub's runners (free, public repo). The fresh-agent runs used the
  `ANTHROPIC_API_KEY` and `OPENROUTER_API_KEY` secrets; no cap was written down for them.

## Keys and settings (names only, no values)

- Actions secrets: `NPM_TOKEN` (preview publishing, for packages without a trusted publisher), `PRIVATE_NAMES`
  (the private-name check), `ANTHROPIC_API_KEY` and `OPENROUTER_API_KEY` (fresh-agent runs).
- npm trusted publishing: the published packages name `.github/workflows/publish.yml` in this repo as their trusted
  publisher. A new publish workflow keeps that file name, or each package's trusted publisher is changed on npm.
  npm stops 2FA-bypass tokens publishing in January 2027, so `NPM_TOKEN` goes once every package has one.
- Previews publish under the npm `preview` dist-tag; `latest` is set by the owner only.
- Branch protection: the old setup asked for a `main` ruleset requiring the `gate` check, with the merge queue and
  merge commits (`setup/slice0-framework-protection.sh` in the project's files). Repo settings in force on
  2026-11-27: auto-merge on, merged branches deleted.

## Checks kept for the new CI

These scripts stay in `scripts/` with their tests in `tests/scripts/`, for the new CI to call:

- `check-line-budgets.ts`: the line-budget check (kept by the owner, 2026-11-29).
- `fresh-agent-report.ts` and `fresh-agent/`: the fresh-agent check, Claude and OpenCode (kept by the owner,
  2026-11-29).
- `check-private-names.ts`: no private name in this public repo (needs `PRIVATE_NAMES`).
- `check-commit-authors.ts`: every commit authored by McThayDT.
- `publish-preview.ts`: the preview publish after each merge to `main`.

## Known flaky tests

- `publish` on `main` (runs 45940697237 and 45966147542, 2026-11-27): npm took the upload, but `waitForNpm` in
  `scripts/publish-preview.ts` did not see the version within its five-minute read-back, so the run went red; the
  version was on npm afterwards. Still open: a wait that does not hang on npm's serving delay.
- `core/tests/features/audio/audio.spec.ts`, "mute(true) puts the master at 0 ...", merge-queue run 46017760960
  (2026-11-27): read 0.5 straight after muting, because a running `AudioContext` writes `gain.value` too. Fixed:
  `createAudio().gain()` answers from the volumes it was given (400 of 400 runs green). Watch for it coming back.
