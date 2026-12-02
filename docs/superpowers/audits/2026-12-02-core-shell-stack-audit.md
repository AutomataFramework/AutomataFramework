# Audit: do core and shell really use our stack?

- Task: independent, skeptical check of the claim "core and shell compose well with our stack" (owner: "prove it").
- Commit: Framework `main` 3a2df99 (Graphify index at 44dce83; current files read for anything newer). Examples `main` 38b56a0.
- Next step: owner decides keep/fix/rebuild. Open decisions: none of mine.
- Auditor: Opus 5.5, medium. Read-only; the run below used an uncommitted throwaway game and spec, deleted after.

## Step 1: what "our stack" is (from the repo's own docs)

Source: `.claude/skills/this-repo/SKILL.md` (Stack) and `docs/superpowers/specs/2026-12-01-stack-move-design.md` (lines 45, 53-55).
Runtime: PixiJS, Nano Stores, mitt, Koota ECS, Rapier, Colyseus, Paraglide JS, smol-toml + Zod 4, Svelte 5 + Tailwind +
anime.js (shell), jsimgui (`?debug`), Tauri + Capacitor (exports). Data: Cloudflare D1 + Prisma. CLI: commander,
@clack/prompts, fs-extra, picocolors. The stack-move spec says Rapier, Colyseus, D1/Prisma, Tauri, Capacitor are not
built yet on purpose ("each comes with the part that needs it"). No input library is part of the stack.

## Step 2: each piece, with evidence

| Piece | Where | Test | Runtime (this audit) | Verdict |
|---|---|---|---|---|
| Koota ECS | `core/src/features/world/traits.ts` (named `trait`/`relation`), `world/snapshot.ts` (snapshot/restore), `context/context.ts:39` (world per game), `game/game.ts:30,41-59` (`init(start, world)`, `state.world`), `game/serialize.ts:14`, `saves/saves.ts:62`, `plays/hash.ts:17` | `core/tests/features/world/world.test.ts`, `tools/tests/.../play-world.test.ts`: 13 pass, 0 fail (`bun test`) | Shell game with 8 star entities; a `query(position, velocity).updateEach` system moved them: tick 31 x=346.5 to tick 215 x=622.5 (shots 02, 03). Pause saved 8 entities to localStorage (`"entities"` present). Reload + Continue: loaded hash `a77f18394627edcb` = saved hash. | **Integrated in core** (state, saves, replay hash). **Not used anywhere else** (see gaps) |
| Svelte 5 | 18 shell files (`screens/*.svelte`, `start.ts` mount) | shell journeys | every screen shot | Integrated |
| Tailwind | `shell/src/features/screens/styles/shell.css` (theme + utilities, no preflight) | build test | shots | Integrated (light: 3 utility uses in .svelte, mostly own CSS on tokens) |
| Nano Stores | 21 shell files (settings, session, navigate, hud...) | shell unit tests | settings persisted | Integrated (shell only; core state is plain JSON by design) |
| mitt | `shell/src/features/bus/bus.ts` (page bus + per-game bus) | events journey | win/pause events | Integrated |
| anime.js | `shell/src/features/screens/moves.ts` (`enter` action, used by `Screen.svelte:4`) | moves journey | Splash sampled each frame: opacity 0 to 0.46, logo `scale(0.92)` to `scale(0.98)` | Integrated (2 moves only; the rest are CSS moves by choice) |
| Paraglide | compiled shell messages `shell/compiled/`, `start.ts:18`, `words/words.ts` (game words first, then shell) | settings journey | Language to Español: heading "Idioma" (shot 06) | Integrated; game-side setup is manual (fixture needs `project.inlang` + vite plugin) |
| jsimgui | `shell/src/features/debug/debug.ts` (lazy import on `?debug`) | debug tests | Window drew fps, tick, hash, screen, buttons (shot 07) | Integrated; shows nothing about the ECS world |
| PixiJS | `2d/src/features/renderer/*`, shapes, text, sprites | 2d tests | all game shots | Integrated (2d, not core/shell) |
| smol-toml + Zod 4 | `core/src/features/content/toml.ts`; Zod in 6 core files, shell formats, 9 tools commands | content tests | content files loaded | Integrated |
| commander / @clack / picocolors | tools, art, create-automata bins | CLI tests | not run | Integrated |
| fs-extra | none | - | - | Not used (spec: "only where it removes code") |
| Rapier, Colyseus, D1+Prisma, Tauri, Capacitor | none (`state.physics` is always null) | - | - | Not integrated, deferred on purpose by spec |

Graphify (index 44dce83): `snapshot()` has 2 callers, `serialize()` and `world.test.ts`. `trait()` is called only from
core's own tests and re-exported from `core/src/index.ts`. No shell, 2d, template or test-game file calls it.

## Gaps found (the real problem)

1. **Nothing outside core's unit tests uses the ECS.** The starter (`create-automata/template/src/game.ts`), the shell's
   own test game (`shell/tests/fixtures/test-game/src/game.ts`, which is also the per-PR preview game), and every example
   (Examples 38b56a0: zero files with `trait(`, `state.world` or `startGame`) keep things in `state.game`.
2. **No browser test touches the world.** `shell/tests` and `2d/tests` have zero mentions of world/entities/trait. This
   audit's run is the first browser proof that an ECS game saves and loads through the shell; it passed.
3. **Two entry points.** The starter's `main.ts` calls bare `run(game)` from 2d: no menus, saves or languages.
4. **The framework offers no ECS helpers.** No systems list, no "draw every sprite entity", no debug entity count;
   a game writes raw Koota queries. That is a fair minimal design, but nothing teaches it.
5. Nit: the `?debug` window covers the HUD's top-left chip (shot 07).

## Hand-rolled code that overlaps a stack piece

- `2d/src/features/text/text.ts`: its own canvas text pictures + LRU cache instead of Pixi `Text`/`BitmapText`.
- `2d/src/features/shapes/shapes.ts`: shapes baked to canvas textures instead of Pixi `Graphics`. Both are deliberate
  (one sprite pool keeps call order), not dead code, but they are code Pixi already has.
- Input (`core/src/features/input/read.ts`) is hand-rolled; the stack names no input library, so not a duplicate.
- No second event bus, store or i18n found beside mitt, Nano Stores and Paraglide.

## Verdict

The owner's question: "are core and shell fully integrated with our stack?" **No, not fully, but the parts built so
far are really wired, not bolted on.** Every runtime piece the spec scheduled for now is used end-to-end and proven in a
browser here. Five pieces (Rapier, Colyseus, D1/Prisma, Tauri, Capacitor) are not in at all, by plan. The ECS is wired
into core's state, saves and replays, but nothing that teaches or shows the framework uses it.

**Recommendation: keep core and shell; fix, do not rebuild.** A rebuild would rewrite the part that works and
keep the same gap. Rough effort, in builder PRs:
- Make the shell test game (and so the preview) ECS-based, plus a browser save/load-with-entities test: 1 PR, about half a day.
- Starter on `startGame` + ECS, one entry point taught: 1 PR, about half a day.
- Optional small ECS helpers (a sprite-draw system, entity count in `?debug`): 1 PR, about a day, only if wanted.
- Examples redone on the ECS: already the owner's rule (2026-12-02 04:09 UTC), one per step.

## Evidence files

Screens in `/mnt/project-files/audits/ecs-stack-audit-screens/`: 01-splash, 02-play-0.5s, 03-play-3.5s,
04-paused-saved, 05-loaded-0.5s, 06-spanish, 07-debug, and `log.json` (ticks, entity values, hashes, anime samples).
Run: `npx playwright test packages/shell/tests/journeys/ecs-audit.spec.ts --project small-phone` with a 1280x720
non-touch viewport, 1 passed (8.6s), on 3a2df99 plus the uncommitted audit game.
