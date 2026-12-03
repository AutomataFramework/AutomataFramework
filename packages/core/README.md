# @automataframework/core

What a game's `update` uses: the tick, input, content files and their schemas. It runs in plain Node, with no
drawing and no clock, so the same inputs always give the same game. Formats may change.

## Reading input in `update`

A game names its actions in its controls file (`config/controls.json`). Each tick, `update` asks about them by name:

- `isDown('jump')`: the action is held this tick.
- `wasPressed('jump')`: the action went down this tick, and only this tick.
- `stick('move')`: a stick's push, `[x, y]`, each from -1 to 1.
- `takePress('jump')`: true once per press, when the game can act on it. See below.

Each takes the player as a last number, from 0 for player 1: `isDown('jump', 1)` is player 2's.

### A press a little early: `takePress`

A player often presses Jump a moment before their character lands. `wasPressed` is true only on the tick the press
went down, so that jump is lost. `takePress` keeps it: ask it only where the game can act, and it says yes once for a
press that went down this tick, or within the action's early time, that no earlier call took.

```ts
update(state) {
  // Asked only on the ground: a press up to the early time before landing still jumps, once.
  if (onGround(state) && takePress('jump')) jump(state)
  return state
}
```

The early time comes from the layout in use. A controls file can list `layouts`, and one can give an action an early
time in seconds (0.5 at most):

```json
{ "id": "easier", "label": "easier", "says": "easierSays", "tap": ["run"], "early": { "jump": 0.2 } }
```

With no early time, `takePress` is true only for a press made this tick. The early times travel with each tick's
inputs, so a replay plays the same on any machine. A new game and a load start with no presses.
