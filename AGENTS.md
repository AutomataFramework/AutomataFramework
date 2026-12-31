# AutomataFramework

AutomataFramework is a TypeScript framework for web games with a Svelte game shell.

## Local verification

Local checks are authorized. Use Node 24, pnpm 10 and Bun from the repository root.

- [ ] Install with `pnpm install --frozen-lockfile`.
- [ ] Run `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test` and `pnpm build`.
- [ ] Check line budgets with `bun scripts/check-line-budgets.ts`. Split oversized parts.
- [ ] For product changes, run the affected journeys with `pnpm test:browser`. Build the test game and starter
  with `node scripts/preview.ts build <empty-output-directory>`, serve them locally and play through the change.
  When behavior changes, update the [feature map](docs/superpowers/features.md) and the public example.
- [ ] For workflow changes, run `actionlint` and check gate results for PRs and main.
- [ ] Run `git diff --check`, inspect staged changes and report what passed or could not run.

## Routing

Use global pstack (poteto-mode) for multi-file changes, shared signatures, design or architecture decisions,
unknown-cause bugs and performance work. Handle trivial edits directly and verify the result on the real artifact.
Global model preferences override pstack defaults.

- Neon orchestrates and reviews code independently.
- Astra implements code.
- Opus designs visuals and reviews all designs, including multi-screen flows.
- Fable creates specs after asking design questions and designs new multi-screen flows.

## Never Block on the Human

Follow the [queue](docs/queue.md) for order and status. Use its linked roadmap rows for requirements.
Follow the [owner rules](docs/owner-rules.md) unless superseded. Finish routine, reversible work without waiting.

- Always ask design questions before writing a spec. Get owner approval for changes to product direction,
  UI mockups or approved golden pictures. Show mockups at real device sizes for approval before building new UI.
- Always capture real screenshots across devices and supported orientations and show them inline.
- Prefer separate public examples that each show one thing.
- Ask before changing dependencies, workflows, protections or accounts, spending money or writing real data.
- Get explicit approval for releases, tags and production deployments.
- If blocked, report the evidence and the smallest decision needed. Continue independent work.

## Implementation

- Agree on observable results. Trace callers, test the change and review the diff.
- Group components, services and utilities by feature. Keep them inside the feature that uses them.
- Use full words in names, including type parameters. End names that have or will have both forms with
  `2D` or `3D`, as in `position2D`. Leave dimensionless names like `screenSize` unsuffixed.
- Inject clocks and random seeds so failures can be replayed.
- Test observable behavior. Fix failures without retrying for green. Never weaken or skip tests to pass a build.

## Game development

- Build a playable vertical slice first. Check art direction and visual hierarchy against approved
  real-device mockups before expanding content.
- Design for touch first. Support gamepad, keyboard, mouse and trackpad in menus and gameplay.
- Set a frame-time budget and measure it on real target hardware. Playwright emulation cannot establish device performance.
- Run heavy rendering and playtest suites on main. Use private GPU runners when needed.

## Skills

- Game-making skills live in `skills/<name>/SKILL.md`. [llms.txt](llms.txt) lists each one with when to use it.
- Start with [automata-core](skills/automata-core/SKILL.md). It routes to the skill for the next change.
- To make a whole game, follow [build-a-game](skills/build-a-game/SKILL.md). It uses
  [run-the-gauntlet](skills/run-the-gauntlet/SKILL.md) and [reimagine-this](skills/reimagine-this/SKILL.md).
- Edit `skills/` only. Run `bun scripts/sync-skills.ts` to refresh the copies, `llms.txt` and the discovery index.

## 3D rendering PRs

- Frame-zero stills cannot clear a 3D rendering PR or an Opus Rule P3 visual review. Show a multi-station
  walkthrough, a 360° camera strip and moving and settled frames at identical poses. Walk and pan across
  shadow frustum edges for each look (`plain`, `vintage`, `modern`) at `low`, `medium`, `high` and `ultra`.
- Before marking ready, run `node scripts/preview.ts build <empty-output-directory>`. Serve the build locally
  in WebKit and inspect motion frames while dragging the camera, walking the route and switching looks and tiers.
- Before merge, report a passing `pnpm test:browser:3d:webkit` on a Mac with Apple WebKit. Check camera motion,
  the walkthrough and flat GPU bytes and listener counts on phone, tablet and desktop in portrait and landscape.

## Delivery

- Work on a branch and run fast checks locally before pushing. Never push to main or force-push.
- Require the fast PR gate and separate `commit-authors` and `private-names` checks that fail closed.
- Keep previews behind Cloudflare Access. Link the playable preview for the current PR commit.
  Before marking the PR ready or merging, check that preview and resolve findings.
- Follow [REVIEW.md](REVIEW.md). Merge green, reviewed PRs directly with a merge commit (`--merge`).
  Never use `--admin` or bypass protection.
- Each push to main runs every unit test and the browser specs its packages reach before npm preview publishing.
  Investigate failures immediately. CI skips the 3D browser packages, so run `pnpm test:browser:3d` locally for
  changes to 3D rendering and at each gate.
- Keep npm trusted publishing in `.github/workflows/publish.yml`. Only the owner sets `latest`.

## Identity and privacy

- For owner work use `McThayDT <107786093+mcthaydt@users.noreply.github.com>` as author and committer.
  Preserve other contributors’ identities. Include a truthful `Checked:` trailer.
- Keep private names, private projects, credentials, tool credits and session links out of public files, logs, commits and PRs.
- End owner PR descriptions with `Requested by **McThayDT**`. Preserve the preview workflow’s link.
  Verify both after every edit.

## Learning

- Apply `principle-encode-lessons-in-structure` to repeated mistakes. Add a regression test, lint rule,
  check script or short rule in [REVIEW.md](REVIEW.md).
- Run a short `reflect` pass at each milestone and record durable lessons in the playbook or docs.
