# Automata Framework stack

The owner chose this stack on November 29, 2026. When a slice plans a piece that uses one of these tools, verify the exact package and version exist and fit the target runtimes. Record the version in that plan and pin it in the owning package.

| Area | Choice |
|---|---|
| Rendering | PixiJS, with WebGPU first and WebGL as the fallback |
| Shared state | Nano Stores |
| Events | mitt |
| Entity component system | Koota (pmndrs) |
| 2D camera | pixi-viewport |
| Deterministic physics | Rapier |
| Multiplayer | Colyseus |
| Game-server persistence | Cloudflare D1 (SQLite), accessed through Prisma and its D1 adapter in a small Cloudflare Worker. Game servers on Fly.io call the Worker. This replaces Neon for game-server persistence. |
| Localization | Paraglide JS |
| Content | smol-toml for TOML, Zod 4 for validation, and JSON for structured content |
| UI | Svelte 5, Tailwind CSS, and GSAP |
| CI | Simulation, visual, and replay goldens, plus end-to-end tests |
| Modular debug tools | imgui-js |
| App packaging | Tauri for desktop and Capacitor for mobile |
| CLI | Commander, `@clack/prompts`, fs-extra, and picocolors |

## Slice 1a

Use the existing PixiJS pin to select the renderer. Exercise WebGPU and the WebGL fallback in the browser. Keep the shared command registry and input schemas as the source of truth for CLI and MCP behavior. Use Commander for argument parsing and help, Clack for the interactive scaffolder, picocolors for terminal output, and fs-extra for copying the template. Run the existing build, command, replay, and browser checks.

E2c integrates and verifies the full stack after the small examples (E2) and before the sample room (E3).
The [Slice 1a plan](superpowers/specs/2026-11-27-shell-plan.md#e2c-full-stack-integration) defines the
proofs and version checks. Use pixi-viewport for the 2D camera. Prove the rest of the stack alongside it,
including Tailwind CSS, GSAP, TOML, hosted room persistence, debugging, and desktop and mobile packaging.
The fixture complements the existing JSON content, keyboard accessibility, and reduced-motion checks.
