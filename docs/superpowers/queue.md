# Queue

The work list, in roadmap order. The coordinator reads it on every wake and starts the next item whose wait is met whenever a writer place is free. One line per item: what it is, its lane, what it waits on, and where it stands (waiting, building, in review, merged).

| Item | Lane | Waits on | Status |
|---|---|---|---|
| Kit v8 setup: rules, hooks, CI gate, previews | 2 | nothing | merged |
| Flake: `publish` read-back times out though npm took the upload | 1 | nothing | waiting |
| Flake: `shell.spec.ts` journey stays on pause after "Go to main menu" (keys, computer profile); same cause as the `settings.spec.ts` flake | 2 | nothing | merged (#30) |
| Stage 1a: a design-patterns audit of the framework's own code (owner, 16:39 UTC), then move the built code onto the stack, then the splat pipeline spike | 2 | Stage 0 spike (Examples) | waiting |
| P5 on iPad and iPhone Safari, measured by the owner on the preview | 1 | Stage 1a | waiting |
| Art package: name the exact GPL source for its wasm before its first npm publish | 1 | nothing | waiting |
| Flake: `settings.spec.ts` "every setting by keys alone" lands on the wrong screen (keys) | 1 | nothing | merged (#30, same fix as `shell.spec.ts`) |
| Hooks: the launcher fails closed on a hook crash; a `gh api graphql` merge through a variable is gated (Graphify, #27; owner card 16:34 UTC), in all four repos | 3 | nothing | merged in Framework #32, Examples #24 and Site #140; Editors #9 waits on Editors #11 (merge queue trigger) |
| Permissions: allow rules for `gh pr merge`, `gh api` (narrowed to this org where sensible), `gh secret set`, `gh variable set`, `gh repo edit` in `.claude/settings.json` of all four repos (owner card 16:53 UTC) | 3 | a writer place, and the hooks fail-closed fix merged (it also edits `.claude/`) | building |
| Hooks: also gate `createCommitOnBranch`, `mergeBranch`, `updatePullRequestBranch` (GraphQL) and REST contents `PUT` (hooks plan audit, finding 8) | 3 | the hooks fail-closed fix merged | waiting |
| Hooks: a command in one repo that names a sibling repo (`gh api repos/<other>/...`, `git -C ../other`, the GitHub tools) is judged by no hook; only `gh pr -R` is gated across repos | 3 | the hooks fail-closed fix merged | waiting |
| Hooks: `env VAR=x gh …` and `env VAR=x git …` skip the command parser | 3 | the hooks fail-closed fix merged | waiting |
| Test: a gamepad press as a screen opens is not undone (same focus race #30 fixed for keys; #30 review note) | 1 | nothing | building |
| Docs: the feature map `docs/superpowers/features.md` is missing on `main` (#30 review note) | 1 | nothing | building |
| Hooks: any session posting as `mcthaydt` can write its own "<sha> PASS" comment, and `mcthaydt` is the only reviewer login `prFlow` accepts, so a builder could approve itself (allow-rules plan audit, finding 10) | 3 | the hooks fail-closed fix merged | waiting |
