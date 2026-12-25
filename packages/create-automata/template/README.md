# __TITLE__

A little 2D game made with Automata Framework: walk the white square onto the yellow one, three times.

- `npm run dev` plays it on your computer.
- `npm run check` looks for mistakes.
- After `npm run build`, `npm run shot -- --pipelines` saves a picture and records what the renderer can prepare
  during loading. Build again to include the optional `public/config/pipelines.json` file.
- `npm run link` puts it on a link anyone can open. Everything in this folder becomes public on GitHub.

`AGENTS.md` is a guide for anyone helping you change the game. Edit it to explain your own rules.
It points to four short guides on files, game data, tools and examples.

## Where things are

- `src/game.ts` is the game: how it is drawn, and the list of rules the framework runs.
- `src/things.ts` names the things in the game: the player (the white square), the coin (the yellow one) and how many
  coins were reached. It puts them where the scene file says.
- `src/rules.ts` is the rules: how the player moves, and what happens when they reach the coin.
- `public/` holds the game's files, each in one of three folders. Change them and play again.
  - `public/config/` is how the game is set up: the controls (and, when you add them, the page around the game and
    its look).
  - `public/screens/` is what the player sees and moves between: the menu, pause, win, the HUD and the flow
    between them.
  - `public/content/` is what the game is made of. `yard.json` is the scene: where the player starts and the places
    the coin goes. Change a number while `npm run dev` runs, and the thing moves in the running game.
  - `npm run check` says when a file is in the wrong folder, and where it goes.

The player and coin live in a `sharedDeepMap` called `yard`. Read it with `const store = simulation.shared(yard)`
and move the player with `store.setKey('player.x', store.get().player.x + 3)`. Each save keeps the value of `yard`. When a game needs many of one kind,
such as forty enemies, make each an entity with traits instead.

`public/screens/hud.json` is what shows over the game while it plays. Today it holds only the pause button; add a
line to it to show a number, such as `{ "type": "text", "shows": "game.yard.reached", "label": "reached", "where": "top" }`,
and put the word `"reached": "Reached"` in `messages/en.json` so it shows in plain words.

The game's own words go in `messages/`, one file for each language, such as `messages/en.json`. It already holds
`howToPlay`, the line on the menu that says what to do: change it when the game changes.

To add a language, list it in `public/automata.json` (`"languages": ["en", "ja"]`) and add its file with the same
words, such as `messages/ja.json`. The menus and the letters already come in English (`en`), Spanish (`es`),
Portuguese (`pt`), Japanese (`ja`), Chinese (`zh`) and Korean (`ko`). `npm run check` names a word that is missing.
