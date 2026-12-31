# Play a game without a screen

Run these commands from the game folder. They use Node and never open a browser.

```sh
npm run play -- --ticks 60 --seed 7
npm run record -- --name move --inputs moves.json --seed 7
npm run replay
```

`play` prints the ending tick, outcome and game state. There are 60 ticks per second.
For the recording, save this input in `moves.json` to hold right for 30 ticks and release it for 10.

```json
[[30, { "down": ["right"] }], [10, {}]]
```

Both `play` and `record` accept a file or inline JSON with `--inputs`.
`record` writes `plays/move.json`. After a change, `replay` runs every recording in `plays/`
and reports any difference in the ending tick or state hash.

## Check input variety

Run `npm run playtest -- entropy --seeds 12 --seconds 10` to compare cautious, greedy and novice play.
Each seed also tests 30 seconds of idle play and of holding or repeatedly pressing each button.
Read `playtests/report.md` and follow its replay links. A failure sets exit code 1. Warnings leave it at 0.
Export `place` and `hazards` on the probe in `src/playtest.ts` to check for safe corners.

## Load the game

In `src/game.ts`, export `const game` or a `createGame()` function. Either can return a promise.
If you export both, the runner uses `game`. Keep browser setup in `src/main.ts`.

![Crates and barrels in the physics example at tick 0](pictures/automated-play.png)

For example, a game that needs 3D physics can wait for the engine before it starts.

```ts
import { defineGame } from '@automataframework/core'
import { loadPhysics3D, physicsModule3D } from '@automataframework/physics'

export async function createGame() {
  const engine = await loadPhysics3D()
  return defineGame({
    modules: [physicsModule3D(engine)],
    start: () => ({}),
  })
}
```

## Keep the probe out of the game bundle

To share a probe with the runner, export `const probe` from `src/playtest.ts`.
The runner loads this file automatically when it exists. Do not import it from
`src/main.ts` or `src/game.ts`. The runner refuses those imports because they
would ship the probe with the game.

[Reproduce](../guides.md#reproduce-a-picture) state [`automated-play`](states.json) from [`physics`](../../packages/examples-3d/physics/src/game.ts) with `automata shot --tick 0 --size computer --file automated-play.png`.
