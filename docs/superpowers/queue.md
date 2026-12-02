# Queue

The work list, in roadmap order. The coordinator reads it on every wake and starts the next item whose wait is met whenever a writer place is free. One line per item: what it is, its lane, what it waits on, and where it stands (waiting, ready, building, in review, merged).

## The order (owner, 2026-12-02: one thing at a time; an example for every feature; core, then 2D, then 3D; test games last)

Spec: `docs/superpowers/specs/2026-12-02-back-on-track-design.md`. One step runs at a time, with one thread per repo it touches. A step is done when its feature, its example (Examples), its readme, its row and page on the Site (the owner's mockup; preview builds while its batch is built) and its feature-map rows are merged and green.

| Step | What | Lane | Waits on | Status |
|---|---|---|---|---|
| 1 | The page around the game (1b B, #68), then its example `core/page-around-the-game` | 2 | nothing | ready |
| Pre-2 | Finish the per-game context (core patterns audit R1, owner card 03:08 UTC): sound requests, cues and loaded content move from module globals into `Context.parts`, drained per game (`takeCues(own)`, `playQueued(own)`), one bounded queue; tests that two contexts share none of them. One pull request; builder Opus 5.5 medium, one review Fable 5.2 medium | 2 | step 1 | waiting |
| 2 | Game loop and state; example `core/open-a-window` gets its readme and its Site row; the Site's examples block from the owner's mockup starts here (preview builds until the core batch goes live) | 1 | Pre-2 | waiting |
| 3 | Input example: `input/move-by-touch` and `input/move-by-gamepad` become one example for touch, pad, keys, mouse, trackpad and remapping | 1 | step 2 | waiting |
| 4 | Accessibility and settings example | 1 | step 3 | waiting |
| 5 | Saves example | 1 | step 4 | waiting |
| 6 | Sound example; first wire game sounds in the shell (core patterns audit S1: `playQueued` has no caller and no sound asset is loaded, so `playSound` never plays), with a journey | 2 | step 5 | waiting |
| 7 | Languages example | 1 | step 6 | waiting |
| 8 | Record and replay example | 1 | step 7 | waiting |
| 9 | Content files example | 1 | step 8 | waiting |
| 10 | Episodes and editions example, and damaged saves get their own words; then the core batch (steps 1 to 10) goes live on the site (owner 02:54 UTC), before step 11 starts | 1 | step 9 | waiting |
| Pre-11 | Pattern audit before 2D (owner 03:04 UTC): `packages/2d` and what the 2D steps reach, against the patterns rule, like `audits/2026-12-02-core-patterns-audit.md`; each finding says before or within its step | 1 | step 10 | waiting |
| 11 | 2D shapes: `shapes/draw-shapes` gets its readme and its Site row | 1 | Pre-11 | waiting |
| 12 | 2D sprites example | 1 | step 11 | waiting |
| 13 | 2D text example | 1 | step 12 | waiting |
| 14 | The 2D test game in Examples `games/`, made from the examples; the Ruken walk on the owner's iPad (run or "assumed to pass, not tested"); then the 2D batch goes live | 1 | step 13 | waiting |
| Pre-15 | Pattern audit before 3D (owner 03:04 UTC): #72's branch and what the 3D steps reach, against the patterns rule, like the core audit; each finding says before or within its step | 1 | step 14 | waiting |
| 15 | 3D drawing, glTF and the stage as a Strategy, copied from #72's branch, with its example; own short spec first, starting from what the owner found messy | 2 | Pre-15 | waiting |
| 16 | Physics from #72, with its example | 2 | step 15 | waiting |
| 17 | Over-the-shoulder camera from #72, with its example | 2 | step 16 | waiting |
| 18 | Orbit camera from #72, with its example | 2 | step 17 | waiting |
| 19 | Fixed camera on a rail from #72, with its example | 2 | step 18 | waiting |
| 20 | Cutscenes from #72, with its example | 2 | step 19 | waiting |
| 21 | The 3D test game in Examples `games/`; then the 3D batch goes live | 1 | step 20 | waiting |
| 22 | Then online (1d), buying (1f), Beautify (1g), in the order the owner picks then | 1 | step 21 | waiting |

## Other work (infrastructure, only when it blocks the order)

| Item | Lane | Waits on | Status |
|---|---|---|---|
| Hooks, top priority (security; kit bug, goes upstream too): the rule hooks miss gh's grouped short flags. A `gh api` call with a group like `-iXPUT` passes `rules.mjs` (exit 0 at main 752be1f) while gh sends PUT, so a squash merge can skip the merge gate with no prompt. Cause: the `apiChecks` short-flag regex `^(-[fFXHqtp])` only matches when the value flag leads the group. Fix: parse grouped short flags (bool flags, then one value flag) and add a `rules.test.ts` case | 3 | nothing | merged (spec #54, build #56) |
| Kit v8 setup: rules, hooks, CI gate, previews | 2 | nothing | merged |
| Flake: `publish` read-back times out though npm took the upload | 1 | nothing | merged (spec #43, fix #47, flaky record closed #52) |
| Flake: `shell.spec.ts` journey stays on pause after "Go to main menu" (keys, computer profile); same cause as the `settings.spec.ts` flake | 2 | nothing | merged (#30) |
| Stage 1a spec: the design-patterns audit (owner, 16:39 UTC) and the stack move's plan (`2026-12-01-stack-move-design.md`) | 1 | nothing | merged (#58) |
| Stage 1a build: move core, 2d, shell and the CLIs onto the stack (spec #58), one pull request; builder Opus 5.5 medium, one review Fable 5.2 medium | 2 | #58 merged | merged (#59) |
| Swap GSAP for anime.js (owner 2026-12-01): the shell's splash moves (`moves.ts`), size measured against GSAP, stack line; builder Opus 5.5 medium, one review Fable 5.2 medium | 2 | the Stage 1a build merged | merged (#61) |
| Splash moves follow-ups (review of #61): `moves.spec.ts` never runs in WebKit (the phone-webkit profile matches only `look.spec.ts`), so the anime.js splash is untested on Safari; and `easeOf` reads an empty part in a cubic-bezier (`cubic-bezier(,1,1,1)`) as 0 instead of an even pace | 1 | nothing | waiting |
| Slice, Stage 1a splat pipeline spike, one pull request (owner 23:38 UTC "by the slice", 00:07 UTC "make the PRs bigger"). Repo Examples: `spikes/splat/**`, one harness case and its feature-map row; its short spec and plan in the pull request body, plan audited. A sector blockout and a simple character become gaussian splats drawn by PixiJS 8 directly, and the character animates. Done: the harness case shows both on the phone, tablet and computer profiles and the frame time is measured; the iPad walk is run or marked "assumed to pass, not tested". Fitting splats into 2d is a later row | 2 | nothing | merged (Examples #46) |
| P5 and the Ruken test game, walked on the owner's iPad on the preview (no iPhone, owner 19:31 UTC) | 1 | the Stage 1a build merged | replaced by step 14 of the back-on-track order |
| Slice, Stage 1b part A, input and accessibility, one pull request (plan in its body, audited). Repo Framework. Owns `packages/core/src/features/input/**`, shell `remap/`, `touch-controls/`, `settings/` and a new `access/`. Touch, pad, keys and mouse with the Mac trackpad first class; per-action remapping; editable vision, hearing and motor presets from one Accessibility entry; cues in both sight and sound; narrated menus. Done: the test game plays with all four inputs and every preset works, each a journey with its feature-map row | 2 | nothing | merged (#70); its example is steps 3 and 4 |
| Slice, Stage 1b part B, the page around the game, one pull request (plan in its body, audited). Repo Framework. Owns shell `host/`, `error/`, `words/`, `sound/`, `frame-counter/` and new `debug/`, `parts/`, `loading/`. Start-up (language first, "a new version is ready"), languages and fonts (English and Spanish), the browser around the game (letterbox, fullscreen, no back swipe or pinch zoom, every error caught), screen parts (pop-up, dialog, progress bar), the sound mixer, the `?debug` overlay on imgui-js, the graphics setting and loading screen, the on-by-default toggles. Shares only small additions to `settings/` and `screens/Shell.svelte` with part A; the second to merge takes main in. Done: the test game runs in English and Spanish, and each piece is a journey with its feature-map row | 2 | a writer place (3 at most) | is step 1 of the back-on-track order (#68) |
| Slice, Stage 1c spec (3D stage, the three camera modes, glTF, cutscenes). Repo Framework: one spec file. Checks Klipp and Rapier exist at exact versions and run beside PixiJS 8 (a throwaway check, not committed); the camera modes and "a skipped cutscene returns to the same playable state" as criteria. Done: the spec merged after its plan audit; if Klipp is missing or does not fit, it goes to the owner as a stack choice | 1 | nothing | replaced by steps 15 to 20 (#72 closed; its spec is their starting point) |
| Slice, Stage 1c build, one pull request: the whole 3D stage, the three camera modes and the cutscene player as the 1c spec says. Done: the 1c done-when, a blockout level plays by touch in all three camera modes and a skipped cutscene returns to the same playable state | 2 | the 1c spec merged | replaced by steps 15 to 20 (#72 closed) |
| Slice, Stage 1e episodes and editions, one pull request (plan in its body, audited). Repo Framework. Owns new `packages/core/src/features/episodes/**`, the save version carry in `packages/core/src/features/saves/`, a new shell `next-episode/` screen and the test game's content; shares one line each in `packages/core/src/index.ts` and `screens/Shell.svelte`. Episodes as content packs (out, coming soon, locked), editions that decide what is open, saves that carry a version and move forward safely between episodes, the next-episode screen. Done: the 1e done-when, the test game has two episodes and two editions, a save carries from episode 1 into episode 2, and the next-episode screen shows | 2 | nothing | merged (#67, 9910f91) |
| Slice, Stage 1d spec (online). Repo Framework: one spec file. Rooms on Colyseus, the lobby, Single player and Multiplayer on the menu, smooth play, the safe server, and where server code lives (a framework package, or the Examples test room `automata-examples-rooms` the Ruken spike runs); checks Colyseus versions. Its build is then one pull request. Done: the spec merged after its plan audit, its build row added here | 1 | a session place (5 at most at once) | moved after step 21 (back-on-track order, step 22) |
| Art package: name the exact GPL source for its wasm before its first npm publish | 1 | nothing | waiting |
| Flake: `settings.spec.ts` "every setting by keys alone" lands on the wrong screen (keys) | 1 | nothing | merged (#30, same fix as `shell.spec.ts`) |
| Hooks: the launcher fails closed on a hook crash; a `gh api graphql` merge through a variable is gated (Graphify, #27; owner card 16:34 UTC), in all four repos | 3 | nothing | merged (Framework #32, Examples #24, Site #140, Editors #9) |
| Permissions: allow rules for `gh pr merge`, `gh api` (narrowed to this org where sensible), `gh secret set`, `gh variable set`, `gh repo edit` in `.claude/settings.json` of all four repos (owner card 16:53 UTC) | 3 | a writer place, and the hooks fail-closed fix merged (it also edits `.claude/`) | merged (spec #35; Framework #38, Examples #33, Editors #15, Site #142) |
| Hooks: also gate `createCommitOnBranch`, `mergeBranch`, `updatePullRequestBranch` (GraphQL) and REST contents `PUT` (hooks plan audit, finding 8); not covered on `main` 8a6e90c: `PR_MUTATIONS` lists none of them, and `\bupdatePullRequest\b` does not match `updatePullRequestBranch` | 3 | the grouped short flags fix (#56) merged, since it also edits `rules.mjs` | deprioritized: product first (owner) |
| Hooks: a command in one repo that names a sibling repo (`gh api repos/<other>/...`, `git -C ../other`, the GitHub tools) is judged by no hook; only `gh pr -R` is gated across repos | 3 | nothing | merged (spec #42, Framework #44, Examples #37, Editors #17, Site #143; upstream Website #115, kit #10) |
| Hooks: `env VAR=x gh …` and `env VAR=x git …` skip the command parser | 3 | nothing | merged (folded into the sibling-repo fix #44; `rules.test.ts` has `env X=1 git push -f` cases) |
| Test: a gamepad press as a screen opens is not undone (same focus race #30 fixed for keys; #30 review note) | 1 | nothing | merged (#36) |
| Docs: the feature map `docs/superpowers/features.md` is missing on `main` (#30 review note) | 1 | nothing | merged (#36) |
| Hooks: any session posting as `mcthaydt` can write its own "<sha> PASS" comment, and `mcthaydt` is the only reviewer login `prFlow` accepts, so a builder could approve itself (allow-rules plan audit, finding 10); not covered on `main` 8a6e90c | 3 | the grouped short flags fix (#56) merged, since it also edits `rules.mjs` | deprioritized: product first (owner) |
| Hooks: the pull-request-body hook refuses the "Generated by Claude Code" footer the proxy re-adds on every write, while CI `commit-authors` strips it (owner's 2026-11-17 choice); the hook and that choice disagree | 3 | nothing | waiting |
| Hooks: pre-existing gaps the command parser misses: `pushd`, `export GH_REPO=…`, `/usr/bin/env`, and routes by numeric repo id (`repositories/<id>/…`) (sibling-repo hooks implementation audit 1; goes upstream too) | 3 | the grouped short flags fix (#56) merged, since it also edits `rules.mjs` | deprioritized: product first (owner) |
| CI: `.github/workflows/publish.yml` lines 16-19 still say "timed out waiting for npm", which the publish read-back fix (#47) made stale; comment-only edit | 3 | nothing | waiting |
| Flake: `plays.test.ts` "content: MCP" schema `required` gets `goal` (shared `schemas` registry, test order); `docs/superpowers/flaky/2026-12-01-content-schema-required.md` | 2 | nothing | merged (#49) |
| Permissions: read-only `gh api` allow rules (quoted org, search, guarded `-X GET`), in all four repos | 3 | nothing | merged (spec #51; Framework #53, Examples #40, Editors #19, Site #145) |
| Open question: does npm move the `preview` dist-tag before it serves the new version? The publish read-back (#47) assumes not; the first run that warns settles it | 1 | the first publish run that warns | waiting |
| Allow rules: gaps found in review: `--hostname` only asks behind `-X GET`; a `%2e%2e` path may not be caught by the `..` check (unverified); a mixed-case method-override header is let through (GitHub ignores it, so low risk) | 3 | nothing (#53 merged) | deprioritized: product first (owner) |
| Hooks: the `git commit` value-flag list omits `--pathspec-from-file` (nit in the grouped short flags plan audit, #54) | 3 | the grouped short flags fix merged | deprioritized: product first (owner) |
| Previews: a playable test-game link on every pull request (`preview.yml`, owner asked again 2026-12-02): Framework #71, Examples #48, Site #151; then fill the `verify` skill (start, drive, stop) against it | 3 | nothing | running |
| Previews: delete old pull request previews (Worker versions and `pr-<number>` aliases) once their pull request closes | 1 | the preview workflow merged | waiting |
| Previews in Editors: the same `preview.yml` (public today; if it goes private again, put the previews behind Cloudflare Access with the `CF_ACCESS_*` service token) | 3 | Editors has a build (`Build: none yet` today) | waiting |
| Previews in Examples: an example and a spike with the same folder name would still overwrite each other in `scripts/preview.ts` `collect` | 1 | nothing | waiting |
| Episodes follow-up (review nit 2 of #67): a save made in a locked episode still plays in an edition that does not open it; fix with buying a locked episode in 1f | 1 | Stage 1f buying | waiting |
| Episodes follow-up (recheck note of #67): a damaged save's slot also reads "From a newer version of the game"; give damaged saves their own words | 1 | nothing | part of step 10 |
| Not built in 1e (named in #67's body): an episode picker on the menu; buying a locked episode (1f); each build stays inside Ruken's limits (1f); tools record/replay flags for an episode; the carry is taken when Play is pressed, so a player who quits on the win screen resumes from their last save in the episode before | 2 | nothing | waiting |
| Hooks: with two checkouts of one repo in a container, the hook handoff refuses chained commands in the second ("The rule hooks of ... were not run for this call"), so single commands with `--dir` are needed (seen in the Stage 1a build, #59) | 3 | nothing | deprioritized: product first (owner) |
| Permissions: ask on GitHub writes only, not on reads or PR text (owner card 2026-12-02 00:06 UTC), in all four repos | 3 | nothing | merging (Framework #64, Examples #45, Editors #21, Site #149) |
| Write-only asks, gap from review: a percent-encoded guarded path (`rule%73ets`, `protectio%6E`) hides a ruleset or protection write from the ask rules | 3 | nothing | waiting |
| Write-only asks, gap from review: repo archive and rename (`-X PATCH -F archived=true`, `-f name=`) run with no prompt; the old word rules did not ask either | 3 | nothing | waiting |
| Write-only asks, gap from review: a manual run of the publish workflow (`actions/workflows/publish.yml/dispatches`) and webhook creation (`hooks -f`) run with no prompt | 3 | nothing | waiting |
| Write-only asks, gap from review: a branch rename (`branches/<b>/rename -f new_name=`) runs with no prompt | 3 | nothing | waiting |
