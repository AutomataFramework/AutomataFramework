# __TITLE__

A little 3D game made with Automata Framework: walk the white capsule onto the yellow box, three times.

- `npm run dev` plays it on your computer.
- `npm run check` looks for mistakes.
- `npm run link` puts it on a link anyone can open. Everything in this folder becomes public on GitHub.

`AGENTS.md` is a guide for anyone helping you change the game. Edit it to explain your own rules.
It points to four short guides on files, game data, tools and examples.

## Where things are

- `src/game.ts` is the game: what is there at the start, and the list of rules the framework runs.
- `src/things.ts` names the things in the game (the capsule and box) and the game's own numbers.
- `src/rules.ts` is the rules: how the white capsule moves, and what happens when it reaches the yellow box.
- `public/` holds the game's files, each in one of three folders. Change them and play again.
  - `public/config/` is how the game is set up: the controls (and, when you add them, the page around the game and
    its look).
  - `public/screens/` is what the player sees and moves between: the menu, pause, win, the HUD and the flow
    between them.
  - `public/content/` is what the game is made of: the level, and later more levels, episodes and credits.
  - `npm run check` says when a file is in the wrong folder, and where it goes.

The rules use a flat floor plan. In `src/game.ts`, `place` maps each position to the 3D floor and places a hint above the box.

`public/screens/hud.json` is what shows over the game while it plays. Today it holds only the pause button; add a
line to it to show a number, such as `{ "type": "text", "shows": "game.reached", "label": "reached", "where": "top" }`,
and put the word `"reached": "Reached"` in `messages/en.json` so it shows in plain words.

The game's own words go in `messages/`, one file for each language, such as `messages/en.json`. It already holds
`howToPlay`, the line on the menu that says what to do: change it when the game changes.

To add a language, list it in `public/automata.json` (`"languages": ["en", "ja"]`) and add its file with the same
words, such as `messages/ja.json`. The menus and the letters already come in English (`en`), Spanish (`es`),
Portuguese (`pt`), Japanese (`ja`), Chinese (`zh`) and Korean (`ko`). `npm run check` names a word that is missing.
