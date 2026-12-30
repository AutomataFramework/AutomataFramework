# Tidebell

The second one-shot test game for the framework, and a bigger one than Loopwick. It is a side-view puzzle platformer. You
keep the bells on a drowned coast, and every bell you ring raises or lowers the whole sea.

- High water lifts you, floats the rafts, tucks the crabs into their shells and opens the sea gates.
- Low water lets you walk the floor and strands the jellies, which make good drums to bounce on.
- Lamps mend your hearts and keep your place. Lose every heart and you spend a flag to come back.
- In the last of the six levels the Undertow follows you. Ring the last bell before it arrives.

|                   | Walk and swim               | Jump, stroke and leap | Ring the bell   |
| ----------------- | --------------------------- | --------------------- | --------------- |
| Touch             | The stick                   | Jump                  | Bell            |
| Keyboard          | Arrows or WASD              | Space or K            | X or J             |
| Gamepad           | Left stick or D-pad         | The bottom button     | The left button |
| Mouse or trackpad | Scroll                      | Right click           | Left click      |

`pnpm dev` plays it. `pnpm check`, `pnpm typecheck` and `pnpm test` check it.

## What it uses

It is built on `core`, `2d`, `2d/light`, `physics/2d`, `shell` and seven of the extensions: `life` for the hearts,
`levels` for the doors and lamps, `goals`, `journal` for the log, `tips`, `difficulty` and `stats`.

## Where things are

- `src/levels.ts` holds the six maps, drawn in letters. `pnpm levels` turns them into tilemaps and places files.
- `src/` has one file for each rule: `tide.ts`, `keeper.ts`, `creatures.ts`, `voyage.ts` and `rules.ts`. `src/draw/` only draws.
- `art/` draws every picture and writes every sound from code. `make-assets.ts` runs it, so neither is kept in the repository.
- `tests/routes.ts` holds the moves of a player made of code, who finishes every level. `pnpm solve` finds new ones after a map changes.
