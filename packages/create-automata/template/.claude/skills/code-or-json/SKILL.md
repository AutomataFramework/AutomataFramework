---
name: code-or-json
description: Use when deciding whether to put game data in a file or in code, or moving it between the two.
---

# Code or JSON

Every feature can be made in code alone. You never need an editor. Keep behavior in code.
For data someone may want to change without touching code, like levels, screens or words, use hand-written JSON.
JSON is the only format for game data files. The game plays the same with the same data either way.

## Where the yellow square goes

Here is the level in `public/content/level.json`.

```json
{
  "format": 1,
  "id": "level",
  "kind": "level",
  "goals": [[260, 20], [260, 140], [20, 140]]
}
```

List the file in `public/automata.json` under `content`. The starter already does this.
In `src/game.ts` and `src/rules.ts`, `content()` looks up that level by its id.

```ts
const spots = content<Level>('level').goals
```

To keep those same spots in code, add this line in `src/things.ts`.

```ts
export const spots: Level['goals'] = [[260, 20], [260, 140], [20, 140]]
```

Import `spots` from `src/things.ts` in both files. Replace `content<Level>('level').goals` with `spots`
where the first square appears and where the next spot is chosen. Keep the index after each lookup.
Remove the unused imports and the level's entry from the content list.

## Check the move

Before editing, save a walk to the first goal with `npm run record -- --inputs '[[80,{"sticks":{"move":[1,0]}}]]'`.
After editing, run `npm run check` and `npm run replay`. The saved walk should end the same way.
Give `npm run play` the same inputs before and after to compare the count. The MCP tool `play_game`
also returns a `hash`, a short code for the final state. It should match both ways.
