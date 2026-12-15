---
name: this-repo
description: Use before any work in this repo: its layout, stack, CI checks, keys (names only) and sized-run lists.
---

# This repo

## Layout

- `packages/`: `core`, `shell` (Svelte 5), `tools` (CLI and `automata mcp`), `2d`, `art` (GPL-3.0-or-later), `create-automata`. All 0.0.1.
- `tests/`, `scripts/` (with tests in `tests/scripts/`), `fresh-agent/`.
- Browser tests: `pnpm test:browser` (Playwright).

## Stack

The owner's own stack (handoff, 2026-12-01), which replaces the kit's Default stack where they differ. Check each
package exists, with its exact version, when the piece that uses it is planned.

- Runtime: PixiJS (WebGPU, WebGL fallback), Nano Stores, mitt, Koota ECS (pmndrs), Rapier deterministic physics,
  Colyseus rooms, Paraglide JS (English and Spanish), smol-toml + Zod 4 + JSON for content, Svelte 5 + TailwindCSS +
  anime.js for the shell (owner chose it over GSAP, 2026-12-01), jsimgui for `?debug` (owner chose it over
  imgui-js, 2026-12-02), Tauri (desktop and Steam) and Capacitor (iOS, Android) for exports.
- Data: Cloudflare D1 with Prisma's D1 adapter; Fly.io room servers reach it through a small Worker.
- CLI: commander, `@clack/prompts`, fs-extra, picocolors.
- Tooling: Node 24, pnpm 10, TypeScript 7, bun (tests and checks), Playwright, Vite.
- Hosting: Cloudflare (Workers Paid, owner 2026-12-01); every pull request gets a playable test-game link from `.github/workflows/preview.yml` (`scripts/preview.ts`, Worker `automata-framework-preview`).
- Tests: goldens (simulation, visual, replay) plus end-to-end tests.
- In cloud sessions set `AUTOMATA_CHROMIUM` to the installed Chromium (`/opt/pw-browsers/chromium`).

## Checks kept for CI

- `scripts/check-line-budgets.ts`, `scripts/fresh-agent-report.ts` with `fresh-agent/` (Claude and OpenCode), `scripts/check-private-names.ts`, `scripts/check-commit-authors.ts`, `scripts/publish-preview.ts` (after each merge to `main`, npm `preview` dist-tag; only the owner sets `latest`).
- npm trusted publishing names `.github/workflows/publish.yml`: keep that file name.
- The browser job runs on `ubuntu-24.04`, no container, with `.github/actions/setup-browsers`: Playwright's browsers
  are cached by Playwright version, their system packages by runner image version, and the runner's Google Chrome is
  removed so the tools use Playwright's Chromium. Raise `v1` in a key to drop a bad entry; never delete one by hand.
  A Playwright version change is the three `package.json` lines (root `@playwright/test`, tools and art
  `playwright-core`, kept equal) and nothing in `ci.yml`.

## Keys (names only)

Actions secrets: `NPM_TOKEN` (stops working for 2FA bypass in January 2027), `PRIVATE_NAMES`, `ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY`, `GRAPHIFY_TOKEN`, `CLOUDFLARE_API_TOKEN`. Variable: `CLOUDFLARE_ACCOUNT_ID`.

## Graphify

Indexed in Graphify (`AutomataFramework/AutomataFramework`). Every session uses it before every change and review.

## Sized runs

The kit's allow lists (`release`, Sized runs) apply as written, less the paths below that the product ships.
- Ships: `packages/*/src/**`, `packages/*/package.json`, `packages/create-automata/**` templates.
- Notes-only pull requests (`CLAUDE.md`, `docs/**/*.md`) skip lint, typecheck, unit tests, build and browser tests
  (`plan` in `ci.yml`). Lint, typecheck, `bun test` and the build otherwise always run whole.
- The browser tests are sized by `scripts/select-browser-tests.ts`; its rules are in
  `docs/superpowers/specs/2026-12-08-sized-ci-runs-design.md` (decision 3). It reads Playwright's import graph
  (`--only-changed`) and the workspace's `package.json` edges plus one written row (tools reaches 2d, shell and
  create-automata), never Graphify. Any doubt runs everything; `main` and the merge queue always do.
- Pieces (Settings in `CLAUDE.md`) are filled by how long each will really take: `pack` replays Playwright's order on
  two workers from the times `main` records in the Actions cache (`browser-times-v1-*`), and keeps the sum filling
  when that is quicker. A pair with no recorded time (a spec `main` has not run) weighs the 90th percentile of the
  known times (owner, 2026-12-09 20:15 UTC). Each piece runs two files at a time, then the selector's `alone` files
  one at a time (each names its record in `docs/superpowers/flaky/`). `browser-all` is told the count and fails on a
  missing or extra report, or unless every chosen test ran once and every piece chose the same.
- `tests/sized-runs.test.ts` fails when a package names one it does not reach by that table: add the edge or the row.


## Commands that never prompt

The owner approves nothing routine. `.claude/settings.json` lets these run with no prompt, so write them this way:
- One command per Bash call: no pipes, loops, `&&` chains or shell variables.
- `gh api` with the endpoint first: `gh api repos/AutomataFramework/<repo>/<path> …`, flags after.
- Reads: no `-X`; add query fields as `?per_page=5` in the endpoint.
- Writes: `-f`/`-F` inline fields with `-X POST|PUT|PATCH`, bodies as one plain line, or a PR or comment body
  from a file with `--input <scratchpad file>` and no `-X` (a plain POST).
- These ask on purpose: any DELETE, `--input` with `-X`, `--method`, writes to rulesets, branch protection,
  releases, tags or transfer, and `default_branch=`, `visibility=`, `private=`, `force=` fields.

## Gotchas

- GitHub `schedule` crons fire late or not at all here; periodic jobs go on a Cloudflare cron.
- Cloud sessions cannot create git tags, set Actions secrets or write rulesets; those run on the owner's Mac through
  Remote Control.
- The cloud proxy adds a "Generated by Claude Code" footer to pull request bodies: write the body to a file, apply it
  with `--body-file`, and check the last line again.
