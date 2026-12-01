# Stage 1a: move the built code onto the stack, with a design-patterns audit

Lane 2 (`packages/core/`, `packages/shell/`, shared code many callers use). Staged: the approach has one real unknown
(a Koota ECS world inside a state that must replay to the same hash), so U0 settles it before anything else is built.
Queue item "Stage 1a: a design-patterns audit of the framework's own code, then move the built code onto the stack,
then the splat pipeline spike". Spec written by the Stage 1a thread (Opus 5.5, medium). Plan audit: Opus 5.5, medium,
a fresh thread. Execution and fixes: Opus 5.5, medium. The one review: Fable 5.2, medium. The owner's 17:21 UTC rule
covers the merge.

Sources: roadmap doc "Revised roadmap", Stage 1 part 1a: "first the built code (core, shell with P5, tools, 2d) moves
onto the stack; last in 1a, the splat spike ... Done when the packages pass their tests on the new stack, the test game
still runs on Ruken on your phone, and a splat sector and an animating splat character show in PixiJS on that phone."
Handoff section 3 (the stack). Owner rules 16:34 and 16:39 UTC (patterns, and the audit first). `main` d1bbd93.

## Stage 1a as queue items

| # | Item | Lane | Waits on |
|---|---|---|---|
| 1 | This spec: the patterns audit and the stack move's plan | 1 (doc) | nothing |
| 2 | Build the stack move (this spec, one pull request) | 2 | 1 merged after its plan audit |
| 3 | Splat pipeline spike: a sector blockout and a simple animating character as gaussian splats in PixiJS (own spec) | 2, staged | 2 merged |
| 4 | P5 and the Ruken test game on the owner's iPad, on the preview (existing row, "P5 on iPad and iPhone Safari") | 1 | 2 merged |

The owner has an iPad and no iPhone (owner, 19:31 UTC), so "on your phone" in the done-when is walked on the iPad;
item 4 says so when it reports.

## The patterns audit

Read on `main` d1bbd93: every file under `packages/*/src` (6,503 lines). Reference: Game Programming Patterns
(gameprogrammingpatterns.com). "Move" means it changes in item 2; "Keep" means the code already uses the pattern well.

| # | Where | What is there | Pattern | Verdict |
|---|---|---|---|---|
| A1 | `core/src/features/input/loop.ts` `startLoop`; `2d/src/features/run/run.ts` `start` | Two fixed-step loops: core's (60 a second, a late frame counts as at most 100 ms) and a second copy inside `run` (at most 5 steps). They already disagree on the burst cap | Game Loop | Move: `run` uses `startLoop`; one loop |
| A2 | `2d/src/features/run/run.ts` `real`; `core/src/features/input/read.ts` `readInputs` | A game with no shell reads raw arrow keys and the pointer itself, so it gets no pad, no touch priority and no bindings | Command (input mapped to actions) | Move: `run` reads through `readInputs` with the game's controls file, or a default one that gives today's names exactly: the `move` stick from the arrow keys, and `pointer` both as a stick and as a down action |
| A3 | `core/src/features/game/game.ts` (`now`, `before`); `2d/src/features/renderer/renderer.ts` (`live`) | Module-level state behind plain calls (`isDown`, `nextSprite`). The plain calls are right for a Raylib-like API, but two games on one page (the splat spike next to a game, the site's examples page) would share them, and tests reset them by hand | Service Locator | Move: one `context` per running game that the plain calls read; `provide` and `reset` are the only ways to change it |
| A4 | `core/src/features/game/game.ts` `State.game` | A game keeps its things in one free-form object; nothing helps it hold many things of a kind | Component (ECS) | Move: `State` gains `world`, a Koota world, beside `game`; `game` stays, so old games still run. See "The world in the state" |
| A5 | `core/src/features/plays/hash.ts`, `core/src/features/saves/saves.ts` | The hash and a save are built from the whole `State` | Snapshot (Memento) | Move: the hash, saves, `play` output and `__automata.state()` see the world only through `snapshot`, and a save rebuilds it with `restore`. See "The world in the state" |
| A6 | `shell/src/features/settings/settings.ts` (its own listener set and storage), and 19 `svelte/store` stores made in `start.ts` and `Shell.svelte` (read in `host.ts` and `Hud.svelte`) | Hand-made observers, and stores only Svelte can read | Observer | Move: Nano Stores; settings on `@nanostores/persistent` with the same key and the same checks |
| A7 | `shell/src/features/start/start.ts` (`send`, `nothing`), flow event strings | Events passed as callback props and strings | Observer, Event Queue | Move: one typed `mitt` bus per game (`win`, `lose`, `pause`, `resume`, `padLost`, `saved`, `screen`); the flow machine takes its events from it |
| A8 | `shell/src/features/start/start.ts` `begin` (about 430 lines), `shell/src/features/screens/Shell.svelte` (894 lines) | One function wires loading, the page, the game, sound, the view, remapping, touch controls and saves; one component draws every screen | Subsystems behind a Facade | Move: `startGame` stays the one call; each concern becomes its own feature that owns its stores |
| A9 | `2d/src/features/renderer/renderer.ts` `preference: 'webgl'` | The stack says WebGPU first | (stack) | Move: WebGPU preferred, WebGL fallback, and `stats()` names which one runs |
| A10 | `core/src/features/content/locate.ts`, `load.ts` | Content is JSON only | (stack) | Move: `.toml` too, through smol-toml, with the same file, line and fix in every mistake |
| A11 | `shell/src/features/theme/css.ts`, `default.ts`, motion classes | CSS variables built by hand from the theme's tokens; moves are CSS transitions | (stack) | Move: TailwindCSS 4, its CSS carried inside `dist/index.js` and its `@theme` pointing at the run-time variables; screen moves on GSAP, scaled by the motion level. See "Tailwind and GSAP in the one shell file" |
| A12 | `tools/src/bin.ts`, `create-automata/src/bin.ts`, `art/src/bin.ts` | Each parses `process.argv` itself | (stack) | Move: commander, built from the registry; `@clack/prompts` for a missing game name; picocolors; fs-extra only where it removes code |
| K1 | `2d/src/features/sprites/sprites.ts`, `renderer.ts` pool | Sprites reused across frames; frame 2 makes none | Object Pool | Keep |
| K2 | `tools/src/features/commands/registry.ts` | One list builds the command line and the MCP server | Command | Keep; commander reads the same list |
| K3 | `shell/src/features/flow/flow.ts` | The flow file as a plain machine | State | Keep |
| K4 | `core/src/features/game/game.ts` `now`/`before` | This tick's inputs and the last, for `wasPressed` | Double Buffer | Keep, inside the context (A3) |
| K5 | `core/src/features/game/game.ts` `Game.update` | The game's whole update in one call per tick | Update Method | Keep: it is the API a newcomer writes |
| K6 | `core/src/features/upgrade/upgrade.ts` | Old files stepped forward one version at a time | Chain of upgrades | Keep |

Not moved in 1a, because nothing built uses them yet (each comes with the part that needs it): Rapier (1c;
`state.physics` stays null), Klipp (1c, still to be checked that it exists), Colyseus (1d), D1 with Prisma (1d and the
site), imgui-js (`?debug`, 1b), Tauri and Capacitor (1f).

## The world in the state

Koota 0.6.6 allows at most 16 live worlds (it throws "Too many worlds created. The maximum is 16"), packs the world's
slot into each entity number, and numbers traits by a module-wide counter. So:

- **Lifetime.** A world belongs to a context (A3): one per running game. `newState` resets that context's world
  (`world.reset()`) instead of making a new one. A replay, `tools play` and a test that needs its own state make a
  context and release it when done (`release()` destroys its world). No code makes a world outside a context.
- **Not in the JSON.** `State.world` is always there and not enumerable, so `JSON.stringify(state)` never sees it.
  The state's serialized form gains one field, `entities`, written by `snapshot(world)` and present only when the
  world has an entity. An empty world adds no bytes: every hash, save and recorded play made before this change stays
  the same, and the save and play formats stay at 1 (an old file is a file with no entities). The hash, `saves.write`,
  `tools play` and `__automata.state()` all serialize through this one path.
- **Stable ids.** `snapshot` lists entities by their number inside the world (world slot and generation bits
  stripped), renumbers them 0, 1, 2 and so on, and writes references between them with the new numbers. Raw Koota
  ids are never written.
- **Stable trait names.** A game makes traits with core's `trait('position', { x: 0, y: 0 })`, which registers the
  name once and throws on a second trait with the same name. `snapshot` keys each value by that name. A save that
  names a trait the game no longer has is a plain problem with its file and a fix.
- **Restore.** `restore(world, entities)` rebuilds a world from a snapshot; `saves.read` uses it. The snapshot of a
  restored world is the same bytes as the one saved.

## Tailwind and GSAP in the one shell file

Games import only `@automataframework/shell`, whose build is one `dist/index.js` with the screens' styles inside it
(`css: 'injected'`). In library mode Vite would write Tailwind's CSS to a separate file no game imports. So the
Tailwind entry CSS is imported with `?inline` and put in one `<style>` when `startGame` mounts the shell, as the
screens' own styles are today. Themes load at run time (`cssVars(look)`), so `@theme` maps each Tailwind token to the
run-time variable (`--color-page: var(--page)` and so on), never to a fixed value.

GSAP's licence is GSAP's "Standard no charge" licence, not MIT. It and every new runtime package (`koota`,
`nanostores`, `@nanostores/persistent`, `mitt`, `smol-toml`) go in the shell's and 2d's `external` list, so the MIT
`dist/index.js` carries none of their code; a game installs them as dependencies. The pull request body names GSAP's
licence for the owner.

## Outcome

Games are written exactly as today (`update(state, inputs)`, `isDown`, `wasPressed`, `stick`, `win`, `lose`, `run`,
`startGame`), and the framework under them runs on the stack: one loop, one input reader, one context per game, a
Koota world in the state, Nano Stores and a mitt bus in the shell, WebGPU first, TOML content, Tailwind and GSAP in the
shell's look, and a commander CLI. Everything that worked still works, and nothing looks different.

## Acceptance criteria

1. **Versions.** Each new package is added at an exact version to the one package that uses it: `koota` 0.6.6,
   `nanostores` 1.5.5, `@nanostores/persistent` 1.3.5, `mitt` 3.0.1, `smol-toml` 1.9.1, `commander` 15.1.0,
   `@clack/prompts` 1.9.0, `fs-extra` 11.4.1, `picocolors` 1.1.1, `tailwindcss` and `@tailwindcss/vite` 4.3.5, `gsap`
   3.15.1 (latest on npm, read 2026-12-01 21:55 UTC). A version under 7 days old on the build day is swapped for the
   newest older one and named in the pull request. Nothing outside this list is added.
2. **Nothing breaks.** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:browser` and `pnpm build` pass, and every
   row of `docs/superpowers/features.md` still names a test that passes. No existing test's assertion is weakened.
3. **One loop (A1).** `packages/2d/src` calls `requestAnimationFrame` nowhere; `run` steps through `startLoop`. A test
   with a fake clock shows a 2-second gap runs at most the core cap of steps, in `run` and in `startGame` alike.
4. **One input reader (A2).** A new journey: in a game with no shell, a gamepad's left stick moves the shape, and touch
   beats the pad in the same tick. It gets a row in the feature map.
5. **Two games, one page (A3).** A browser test starts two `run` games on two canvases; holding right in one moves only
   its own shape, and each draws only its own sprites.
6. **Same hash with a world (A4, A5).** Property test: a game with 200 entities in its Koota world, with entities
   added and removed as it plays, replayed ten times from its recorded play, gives the same hash each time, in Node
   and in Chromium; a save of it reads back (through `restore`) to the same hash; adding or removing one entity changes
   the hash; the same play run in a world in another slot gives the same hash; 1,000 `newState` and replay cycles run
   without a throw. A play and a save recorded on `main` before this change load and give the same hash. The existing
   replay test still passes unchanged.
7. **Old games run.** The `create-automata` template, the shell's test game and the Examples repo's `core`, `input`
   and `shapes` examples build and pass their checks against this branch's packages with no change to their code.
   How, before the merge: `pnpm pack` each changed package into a folder outside both repos, clone Examples into a
   throwaway folder there, point its `@automataframework/*` packages at the tarballs with `pnpm.overrides`, then run
   `pnpm install`, `pnpm check:games` and `pnpm build:games`. The pull request body lists the commands and their
   results. The throwaway clone is never pushed.
8. **Stores (A6).** No file under `packages/*/src` imports `svelte/store` (a test reads the files). The settings
   journeys ("every setting by touch, pad or keys alone, kept after a reload") pass, and a settings value written by
   `main` is read back by this branch (same key, same shape).
9. **Events (A7).** `events` is exported from the shell; a browser test subscribes and sees `pause`, `resume`, `win`,
   `lose` and `padLost` in the order the shell journey makes them.
10. **WebGPU first (A9).** In Chromium with WebGPU on, `stats().renderer` is `webgpu`; with it off, `webgl`, and the
    shape journey still draws. `automata smooth` prints which renderer it measured.
11. **TOML (A10).** A theme and a flow written as `.toml` load the same as their JSON twins; a mistake in a `.toml`
    file names the file, the line and a fix, as JSON mistakes do.
12. **Nothing looks different (A11).** Every `look.spec.ts` case passes unchanged (it measures computed styles: card,
    type, parts, corners, focus, contrast, motion). Before U4 starts, the implementer adds a screenshot of every shell
    screen at the three sizes of the device matrix, taken on `main`; after U4 each matches pixel for pixel. Those
    screenshots are a check for this pull request only, not new goldens. The "less motion" journeys pass with GSAP
    doing the moves: level 2 has no moves at all. Screenshots are taken at motion level 2, or once every move has
    settled, so timing cannot make them differ. The built shell `dist/` has no `.css` file, and no new runtime
    package's code is inside `dist/index.js` (a test reads the build).
13. **Smaller pieces (A8).** `start.ts` is under 200 lines and `Shell.svelte` under 400; no new file is over 300.
    Line budgets hold (`scripts/check-line-budgets.ts`).
14. **CLI (A12).** `automata --help` lists every command in the registry with its summary; every command's
    command-line test passes unchanged; `create-automata` with no name asks for one, and with no terminal (CI) fails
    in plain words at once instead of waiting.
15. **Size and speed, measured.** The shell test game's built JavaScript, gzipped, is measured on `main` and on the
    branch, and both numbers go in the pull request; growth over 60 KiB stops the build and is reported. `automata
    smooth` on the computer profile is no worse than on `main` (a software renderer is "not measured").
16. **Run like a person.** `verify` drives the shell journey (splash, menu, play, pause, settings, win) and a no-shell
    game with keys and a pad, on the branch's preview link.

## Boundaries

- Nothing a game author writes changes (criterion 7). No new screen, setting or command.
- No `.claude/` file, hook, CI workflow or `tests/golden/` change. A screenshot that moves is a bug in this move, not a
  new golden.
- Examples, Editors and Site are not edited. A break there found by criterion 7 is fixed in Framework.
- Duration (estimate): 4 to 6 days of build, then the review. Overrun at 12 days: reassess and report.

## Plan

One branch, one pull request, units in this order. The implementer checks each unit's criteria before the next.

| Unit | Waits on | Files it owns | Output | Check | Done |
|---|---|---|---|---|---|
| U0 Spike | nothing | a scratch test under `packages/core/tests/spike/`, deleted at the end | A note in the pull request: does a Koota world snapshot to the same bytes after a replay, with entities added and removed? Does `restore` rebuild it to the same bytes? Do trait names survive a change in the order traits are defined? Do 1,000 reset cycles run without a throw? Does PixiJS start WebGPU in the CI Chromium? | The note's numbers. **Stop rule:** 10 replays of 200 entities with adds and removes, in Node and in Chromium, must give identical snapshot bytes every time, `restore` must give back the same bytes, two definition orders must give the same snapshot, and 1,000 cycles must not throw. If any fails, stop and report to the coordinator with a recommendation (it would be a stack choice for the owner); if WebGPU does not start in CI, WebGPU tests run only where it does and the rest use WebGL, said in the note | done (build, branch `claude/project-thread-jtiboo`) |
| U1 Core | U0 | `packages/core/src/**` | context (A3), `world`, `trait`, `snapshot` and `restore` (A4, A5), TOML (A10) | Criteria 6, 11; existing core tests | done (build, branch `claude/project-thread-jtiboo`) |
| U2 2d | U1 | `packages/2d/src/**` | `run` on `startLoop` and `readInputs` (A1, A2), WebGPU first (A9), the renderer in the context (A3) | Criteria 3, 4, 5, 10 | done (build, branch `claude/project-thread-jtiboo`) |
| U3 Shell state | U1 | `packages/shell/src/features/{start,host,settings,flow,saves-screen,remap,touch-controls}/**` | Nano Stores, the mitt bus, `begin` split into features (A6, A7, A8) | Criteria 8, 9, 13; every shell journey | done (build, branch `claude/project-thread-jtiboo`) |
| U4 Shell look | U3 | `packages/shell/src/features/{theme,screens,hud}/**`, the shell's Vite config | Tailwind carried inside `dist/index.js` and mapped to the run-time variables, GSAP moves, the `external` list, `Shell.svelte` split (A8, A11) | Criteria 12, 13 | done (build, branch `claude/project-thread-jtiboo`) |
| U5 CLI | nothing (beside U1 to U4) | `packages/{tools,create-automata,art}/src/bin.ts` and their arg handling | commander, clack, picocolors (A12) | Criterion 14 | done (build, branch `claude/project-thread-jtiboo`) |
| U6 Whole | U1 to U5 | the pull request body | Criteria 1, 2, 7 (the packed-tarball run), 15, 16, GSAP's licence named, the feature map row, and this table marked done | The full checks once | done (build, branch `claude/project-thread-jtiboo`) |

Each refactor names its pattern in a one-line comment only where the code does not show it.
