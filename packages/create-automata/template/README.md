# __TITLE__

A little 2D game made with Automata Framework: walk the white square onto the yellow one, three times.

- `npm run dev` plays it on your computer.
- `npm run check` looks for mistakes.
- `npm run link` puts it on a link anyone can open. Everything in this folder becomes public on GitHub.

## Where things are

- `src/game.ts` is the game: what is there at the start, and the list of rules the framework runs.
- `src/things.ts` names the things in the game (the two squares) and the game's own numbers.
- `src/rules.ts` is the rules: how the white square moves, and what happens when it reaches the yellow one.
- `public/` holds the numbers, levels and screens. Change them and play again.

Things you can see, or that there can be many of, are things in the game's world: each has a `position2D` and a
`shape2D`, and the framework draws them. The game's other numbers, like how many yellow squares were reached, are in
the store: read them as `state.game.reached`, and change them with `state.store.setKey('reached', 2)`.

`public/content/hud.json` is what shows over the game while it plays. Today it holds only the pause button; add a
line to it to show a number, such as `{ "type": "text", "shows": "game.reached", "label": "reached", "where": "top" }`,
and put the word `"reached": "Reached"` in `messages/en.json` so it shows in plain words.

The game's own words go in `messages/`, one file for each language, such as `messages/en.json`.
