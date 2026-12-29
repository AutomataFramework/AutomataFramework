---
name: code-or-json
description: Use when deciding whether to put game data in a file or in code, or moving it between the two.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Code or JSON

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

Every feature can be made in code alone. You never need an editor. Keep behavior in code.
For data someone may want to change without touching code, like levels, screens or words, use hand-written JSON.
JSON is the only format for game data files. The game plays the same with the same data either way.

## Where the yellow square goes

In the 2D starter the yellow square is called the coin. The scene file `public/content/yard.json` says where
it goes, one place after the other, and where the player starts.

```json
{
  "format": 1,
  "id": "yard",
  "uid": "uid://f0ap4nrapkvoa",
  "kind": "scene2D",
  "objects": [
    { "id": "player", "position2D": { "x": 20, "y": 20 } },
    { "id": "coin", "position2D": { "x": 260, "y": 20 } },
    { "id": "coin-2", "position2D": { "x": 260, "y": 140 } },
    { "id": "coin-3", "position2D": { "x": 20, "y": 140 } }
  ]
}
```

List the file in `public/automata.json` under `content`. The starter already does this.
In `src/things.ts`, the game looks up the scene by its id and asks where a thing stands.

```ts
placeOf2D(simulation.content(scene2D, 'yard'), 'coin')
```

Keep the current places in a `sharedDeepMap` key named `yard` from core.
List it in `defineGame({ shared: [yard] })`. A system reads `simulation.shared(yard).get().coin` and writes
`simulation.shared(yard).setKey('coin', place)`. Each simulation gets its own store. Use an observer for
events during play and leave store subscriptions to the HUD.

Change a number while the game runs with `npm run dev`, and the coin moves at once.

To keep those same places in code, add this to `src/things.ts`.

```ts
const places: Record<string, { x: number; y: number }> = {
  player: { x: 20, y: 20 },
  coin: { x: 260, y: 20 },
  'coin-2': { x: 260, y: 140 },
  'coin-3': { x: 20, y: 140 },
}
```

Then replace `placeOf2D(simulation.content(scene2D, 'yard'), 'player')` with `places.player`, and
`placeOf2D(simulation.content(scene2D, 'yard'), place)` with `places[place]`.
Remove the unused import, check references and run `npm run delete -- scene2D yard`.

## Check the move

Before editing, save a walk to the first goal with `npm run record -- --inputs '[[80,{"sticks":{"move":[1,0]}}]]'`.
After editing, run `npm run check` and `npm run replay`. The saved walk should end the same way.
Give `npm run play` the same inputs before and after to compare the count. The MCP tool `play_game`
also returns a `hash`, a short code for the final state. It should match both ways.
