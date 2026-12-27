# Saves and replays

![The sample game’s first language selection](pictures/saves-and-replays.png)

Choose a language, start a run and collect a checkpoint. Reload the save and check the player
position and inventory. Language is a player preference. Keep progress in the saved game state.

To check a rule change, record a short run from your game folder.

```sh
npx automata record --name first-walk --seed 17 --inputs '[[30,{"sticks":{"move":[1,0]}}],[10,{}]]'
npx automata replay
```

Keep `plays/first-walk.json` with the test. Run replay again after the edit. If the end hash
changes, find the first differing tick before replacing the recording.

[Reproduce](../guides.md#reproduce-a-picture) state [`saves-and-replays`](states.json) from [`sample-3d`](../../packages/sample-3d/src/main.ts)
with `automata shot --tick 0 --size computer --file saves-and-replays.png`.
