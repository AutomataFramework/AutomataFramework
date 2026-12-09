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

On a touch screen the stick stays in its place. A controls file that says `"touchStick": "floating"` has the stick
come to the thumb wherever it lands on the stick's half of the screen; `"fixed"`, the same as leaving it out, keeps it.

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

## Sound

`update` only asks for sound; the page plays what was asked once a frame, so sound never changes the state, a hash,
a save or a replay. Sounds are named in the game's manifest.

- `playMusic('garden')`: music by name. It fades in over 1.5 s while what played before fades out, and it loops.
  `playMusic('garden', { resume: true })` picks up where the track had got to. `stopMusic()` fades it out.
- `playBackground('wind')` and `stopBackground()`: background sound (wind, a crowd) under the music, on its own
  volume. It behaves as music does.
- `playSound('chime')`: an effect. At most 16 play at once, the oldest stopping first; the same one asked again
  within 0.1 s plays once; each copy is a little higher or lower. `{ pitch: 0 }` plays it as it is (a voice line, a
  tune), and `{ pitch: 0.2 }` lets it vary more, up to 0.5.

Ask for the music every step, from the state, not only when something changes: asking for the track that already
plays does nothing, and after a load, a Continue or a retry the right track then plays by itself.

A sound that did not load plays nothing, keeps what plays and is named once in a warning. Before the person first
touches or presses (browsers keep sound off until then), music and background sound wait and start from their
beginning; effects asked for are dropped, not played late.

## Adding a language

The framework speaks six languages: English (`en`), Spanish (`es`), Portuguese (`pt`), Japanese (`ja`), Chinese in
simplified letters (`zh`) and Korean (`ko`). To add one to a game:

1. List it in `public/automata.json`: `"languages": ["en", "ja"]`.
2. Add `messages/<language>.json` with the game's own words in it, the same names as `messages/en.json`:
   `messages/ja.json` holds `{ "howToPlay": "白い四角を黄色い四角まで、3回動かそう。" }`.

The menus' words and the letters (Noto Sans) come with the framework. A player's device downloads a language's
words and letters only when that language is picked. `automata check` names a words file that is missing, and a word
missing from one.
