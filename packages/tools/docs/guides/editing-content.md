# Editing content

![A crate placed in the courtyard](pictures/editing-content.png)

Pick a scene object by id and note its old position. In the 2D starter, open
`public/content/yard.json` and find `coin`. To move its x coordinate with a checked edit, run
the following from the game folder.

```sh
npx automata edit --ops '[{"op":"set","file":"content/yard.json","path":["objects",{"id":"coin"},"position2D","x"],"from":260,"to":180}]'
npx automata check
```

A stale starting value protects someone else’s edit. Read the current file before trying another
change. Restart the yard and verify the coin moved and the player still starts at the same place.

[Reproduce](../guides.md#reproduce-a-picture) state [`editing-content`](states.json) from [`props`](../../packages/examples-3d/props/src/main.ts)
with `automata shot --tick 0 --size computer --file editing-content.png`.
