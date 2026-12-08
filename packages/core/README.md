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

## Saves

`createSaves(store, gameId, now, version)` keeps a game's four slots, `auto` and `1` to `3`, behind a small
key-value store (`browserStore()` in the browser). A save file is plain JSON:

```json
{
  "format": 1,
  "id": "my-game-auto",
  "game": "my-game",
  "savedAt": 1796760000000,
  "tick": 840,
  "state": { "tick": 840, "seed": 7, "players": [{ "id": 0 }], "outcome": null, "physics": null, "game": {} },
  "played": 5400,
  "picture": "data:image/jpeg;base64,/9j/4AAQ..."
}
```

`version`, `episode` and `carried` appear only when a game has them. Two facts are for the save cards, and both are
optional:

- `played`: the ticks played in the whole playthrough (60 a second), a whole number, 0 or more. A save without it,
  or with anything else there, reads as its `tick`. It is not part of the state, so hashes and replays never see it.
- `picture`: a small picture of the game as it was saved, kept only when it is a JPEG or WebP data URL of at most
  24,000 characters with only base64 letters after the comma. Anything else, an address included, is dropped on
  write and on read, and the save still reads.

`write(slot, state, { played, picture })` takes them, and `list()` hands them back on each row (`played` always,
`picture` when there is one); `aboutOf(slot)` gives `played` too. A game that passes neither writes the file it
always wrote. When the device refuses a save, `write` tries once more without the picture; if that fails too, it
gives one plain problem and the save already in the slot is kept. `remove(slot)` empties one slot.

### When to call `checkpoint()`

Call `checkpoint()` in `update` or a system when the player reaches something worth keeping: a star collected, a
door passed, a boss beaten. The shell autosaves at the end of that step; many calls in one step are one save, and
the mark is never part of the state, so hashes and replays stay the same. Pausing does not save.
