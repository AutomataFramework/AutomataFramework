# Guides

- [Your first 2D game](guides/first-2d.md)
- [Your first 3D game](guides/first-3d.md)
- [3D rules and hidden gems](guides/3d-rules.md)
- [How a hit feels](guides/hit-feel.md)
- [Sprites](guides/sprites.md)
- [Light and depth in 2D and 3D](guides/light-and-depth.md)
- [Looks and filters](guides/looks-and-filters.md)
- [Materials and lights](guides/materials-and-lights.md)
- [Characters](guides/characters.md)
- [Rooms and portals](guides/rooms-and-portals.md)
- [Cutscenes and missions](guides/cutscenes-and-missions.md)
- [Saves and replays](guides/saves-and-replays.md)
- [Play a game without a screen](guides/automated-play.md)
- [Test a game with window.__automata](guides/testing-with-automata.md)
- [Editing content](guides/editing-content.md)
- [Content files, 2D lighting, sound and physics](guides/content-and-2d-essentials.md)
- [Writing an extension](guides/writing-an-extension.md)
- [Exporting](guides/exporting.md)

## Reproduce a picture

After [setup](../CONTRIBUTING.md#set-up), run these commands from the repository root. Choose an empty output directory.

```sh
pnpm build
node scripts/preview.ts build dist/guide-preview
node scripts/guide-pictures.ts dist/guide-preview first-2d
```

Replace `first-2d` with any [state name](guides/states.json), or omit it for all pictures. Each state selects a built game, a viewport and a tick. Tick 0 captures the first ready frame. For later ticks, the command starts play and waits until the game reaches or passes the requested tick.

The script copies the game to a temporary folder as `dist` and runs the guide’s shot command. In the two standalone scenes it reads the canvas readiness marker in place of the shell’s ready flag.
