---
name: automata-core
description: Use when starting a game or choosing the commands and skill for the next change.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Automata core

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

Run `npm install` in the starter. Start with `npm run content` (`list_content`) for kinds and file shapes.
Try a reversible change in a scratch game. Run `npm run create -- palette dusk --values '{"colours":["#223344"]}'`,
inspect the result and run `npm run delete -- palette dusk` after checking for references.
Use `npm run new -- system collect` and check the new system appears in `onTick`. Fill in its TypeScript.

## How the game fits together

The manifest in `public/automata.json` lists assets and content. A kind defines each file's shape.
A system reads input and updates the simulation on a fixed tick. Drawing reads the result.
Keep rules independent of the renderer. A replay with the same seed and inputs should end at the same hash.
For 2D, start with the yard scene and move the coin. For 3D, move the shoulder camera and switch looks with L.
Read the first 2D or 3D guide with `search_docs` before changing the starter.
Register a shared key in the game's `shared` array. Each simulation owns its own Nano Stores instance.

```ts
import { sharedDeepMap, type Simulation } from '@automataframework/core'

const score = sharedDeepMap('score', { coins: 0 })
function collect(simulation: Simulation) {
  const store = simulation.shared(score)
  store.setKey('coins', store.get().coins + 1)
}
```

Call this on pickup. Subscribe from the HUD and keep drawing effects out of the save.
Use `search_docs` with `{"action":"search","query":"sharedDeepMap"}` and then
`{"action":"read","path":"api/core.md"}` for the installed reference.

## Pick a skill

| Task | Skill |
| --- | --- |
| Find a file or a manifest entry | `where-things-go` |
| Choose between data and a system | `code-or-json` |
| Check, play, replay, export or use MCP | `use-the-tools` |
| Find a small working example | `find-an-example` |
| Stage and light a 2D scene | `author-2d-scene` |
| Draw pixel art or quantize generated images | `make-pixel-art` |
| Lay out and light rooms or sectors | `build-an-environment` |
| Assemble a solid prop from primitives | `build-a-piece` |
| Add trim, signs and decals | `dress-with-anatomy` |
| Choose a 3D renderer and quality settings | `choose-a-look` |
| Specify an asset and its rights | `brief-an-asset` |
| Bring in a model | `prepare-a-prop` |
| Prepare a map or decal | `prepare-a-texture` |
| Bring in audio | `prepare-a-sound` |
| Shape and dress a figure | `author-a-character` |
| Fit BVH motion to a figure | `import-a-clip` |
| Animate actors and speech | `direct-a-performance` |
| Inspect pictures before sharing | `inspect-before-showing` |
| Plan and build a whole game from one request | `build-a-game` |
| Make a better-looking target from a real capture | `reimagine-this` |
| Judge play, fun and looks against a bar | `run-the-gauntlet` |

After a change, run `npm run check`, play the affected move, replay, build and inspect a screenshot.
