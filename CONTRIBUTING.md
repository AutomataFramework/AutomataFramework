# Contributing

## Pull requests from a fork

GitHub withholds repository secrets from forks. All other checks run, but the required
`private-names` job cannot read `PRIVATE_NAMES` and fails. A green `gate` can still leave the merge
blocked. Its own names job only runs on main. The separate pull request check stays red.
No setting lets a fork pass it. Never give a fork the secret.

1. Open your pull request from the fork as usual. Expect a red `private-names` check linking here.
2. A maintainer reviews the change, pushes the same commits with the same author to a branch in this repository and opens a pull request there. All checks run, including `private-names`.
3. The maintainer links the original pull request in the new one. Review continues there. After merge, the maintainer closes the original with a link.

## Set up

Install Node 24, pnpm 10 and Bun. Use LF line endings. From the repository root run
`pnpm install --frozen-lockfile` and `pnpm exec playwright install`. Create a branch for your change.

Run the local checks in a shell that supports `&&`. The test command builds the packages first.

```sh
pnpm lint && pnpm knip && pnpm typecheck && pnpm test && bun scripts/check-line-budgets.ts && pnpm test:browser && git diff --check
```

## Extend a game

Follow the [module policy](docs/architecture.md#module-policy). Keep one domain together, import through
public entries, and test the result through a game. Add a [feature row](docs/superpowers/features.md)
and a [migration note](CHANGELOG.md) for a public change. After building, run `node scripts/api-docs.ts`.
Run `node scripts/audit-tsdoc.ts --beginner` to check the README, cheatsheet and both starters.
Run `node scripts/audit-tsdoc.ts` to check every public entry. The test suite rejects missing summaries,
missing `@param` descriptions for named arguments and missing `@example` blocks on beginner functions.

- **Kind**. Define the file schema and references with `kind`, register it in `kinds` and list a sample file in the manifest. Check a valid file and a broken reference with `automata check`.
- **Node**. Declare the pictures a `RenderNode` reads and writes. Return each output by name from `build`, then pass it in `module3D`’s `nodes` list. Test a frame and a missing input.
- **Filter**. Implement `ScreenFilter`, list it in the rendering module's `filters` and enable the same name in scene settings. Compare a frame with the switch on and off.
- **Action**. Add a `GameAction` to `actions`. Validate its arguments, change simulation state on a tick and replay a command that triggers it.
- **Tool module**. Use `defineTools` from `@automataframework/tools`. Give each command an input schema and a handler. Exercise the same command through the CLI and MCP.

## Review

Link evidence for each answer. Reviewers answer independently. One no blocks merge.

- [ ] **Cold read.** Can a person who has not seen the change read its main file once and say what it does in two sentences?
- [ ] **Names.** Does each public name say what the thing is, in full words, with `2D` or `3D` where both forms can exist?
- [ ] **Flow.** Is every function shallow, and does it do one thing?
- [ ] **Patterns.** Is each pattern named, and does it solve a problem that exists in this unit?
- [ ] **DRY.** Did the author search for an existing helper? Does the duplicate test pass with fewer allowed rows, or the same?
- [ ] **KISS and YAGNI.** Does every new option, type parameter, hook and port have a caller or a test here?
- [ ] **SOLID and separation.** Does simulation code stay free of render and host imports? Does each adapter pass the shared suite?
- [ ] **Comments.** Does each comment give a reason that the code cannot show?
- [ ] **Samples.** Does each sample read like a description of the game?
