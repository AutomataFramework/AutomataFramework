# __TITLE__

A little 2D game made with Automata Framework: walk the white square onto the yellow one, three times.

- `npm run dev` plays it on your computer.
- `npm run check` looks for mistakes.
- `npm run link` puts it on a link anyone can open. Everything in this folder becomes public on GitHub.

`AGENTS.md` is a guide for anyone helping you change the game. Edit it to explain your own rules.
It points to four short guides on files, game data, tools and examples.

## Where things are

- `src/game.ts` is the game: what is there at the start, and the list of rules the framework runs.
- `src/things.ts` names the things in the game (the two squares) and the game's own numbers.
- `src/rules.ts` is the rules: how the white square moves, and what happens when it reaches the yellow one.
- `public/` holds the game's files, each in one of three folders. Change them and play again.
  - `public/config/` is how the game is set up: the controls (and, when you add them, the page around the game and
    its look).
  - `public/screens/` is what the player sees and moves between: the menu, pause, win, the HUD and the flow
    between them.
  - `public/content/` is what the game is made of: the level, and later more levels, episodes and credits.
  - `npm run check` says when a file is in the wrong folder, and where it goes.

Things you can see, or that there can be many of, are things in the game's world: each has a `position2D` and a
`shape2D`, and the framework draws them. The game's other numbers, like how many yellow squares were reached, are in
the store: read them as `state.game.reached`, and change them with `state.store.setKey('reached', 2)`.

`public/screens/hud.json` is what shows over the game while it plays. Today it holds only the pause button; add a
line to it to show a number, such as `{ "type": "text", "shows": "game.reached", "label": "reached", "where": "top" }`,
and put the word `"reached": "Reached"` in `messages/en.json` so it shows in plain words.

The game's own words go in `messages/`, one file for each language, such as `messages/en.json`. It already holds
`howToPlay`, the line on the menu that says what to do: change it when the game changes.

To add a language, list it in `public/automata.json` (`"languages": ["en", "ja"]`) and add its file with the same
words, such as `messages/ja.json`. The menus and the letters already come in English (`en`), Spanish (`es`),
Portuguese (`pt`), Japanese (`ja`), Chinese (`zh`) and Korean (`ko`). `npm run check` names a word that is missing.
