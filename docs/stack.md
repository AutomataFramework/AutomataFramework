# Automata Framework stack

The owner chose this stack on November 29, 2026. When a slice plans a piece that uses one of these tools, verify the exact package and version exist and fit the target runtimes. Record the version in that plan and pin it in the owning package.

| Area | Choice |
|---|---|
| Rendering | PixiJS, with WebGPU first and WebGL as the fallback |
| Shared state | Nano Stores |
| Events | mitt |
| Entity component system | Koota (pmndrs) |
| Camera | Klipp (pmndrs) |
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

Existing JSON content, shell styling, and animation stay in service. Adopt Tailwind CSS and GSAP in the next shell work that changes styling or motion, with the same accessibility and reduced-motion requirements. Introduce TOML when a content plan calls for it. Future slices bring in the other tools as their respective features need them.
