# From a game definition to a frame

```text
defineGame({ modules, shared, traits, systems })
      |
      v
createEngine()  ->  build(): async, loads modules and content once
      |
      v
EnginePlan + ContentSet  ->  createSimulation(plan, content, start): synchronous
      |
      |  onStart    once for a new run
      |  onTick     60 times a second. Changes the game. Hashed, saved, replayed.
      v
Simulation  --- onPrepare (read only) --->  Renderer
                                              |
                                              |  onDraw   sprites and the 3D render graph, on one three renderer
                                              v
                                            picture
Simulation  --- effects --->  shell  --->  HostPort: sound, haptics, files, platform
```

## Package graph

Each arrow points to the public packages a package needs at runtime. Optional renderers and tools
stay out of the tick. See the [entry signatures](api/) for individual imports.

- **2d** → core
- **3d** → core
- **art** → no framework dependencies
- **base-figures** → no framework dependencies
- **characters** → 3d, base-figures, world-builder, core
- **core** → no framework dependencies
- **create-automata** → no framework dependencies
- **extensions** → core, shell
- **physics** → 2d, 3d, core
- **rooms** → core
- **shell** → core
- **tools** → art, core
- **world-builder** → 3d, art, core
- **worlds** → 3d, core, extensions, physics

## Module policy

Keep a domain in one folder under `src`. List it in `modules.json` in dependency order.
Import earlier modules through their public surface and other packages through their declared exports.
Keep the simulation independent of rendering and the host. Pass clocks, seeds and host services into
the code that needs them. Begin with a small module and split along domain lines before it exceeds
700 lines. The budget counts blank lines and comments except lines containing only TSDoc and
whitespace in TypeScript, JavaScript and Svelte scripts. Aim for 400–500 lines. Run `bun scripts/check-line-budgets.ts`
and the module graph tests after moving code.
