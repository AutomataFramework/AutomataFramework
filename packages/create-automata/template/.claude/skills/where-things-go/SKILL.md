---
name: where-things-go
description: Use when adding, moving or looking for a file in the game, from a menu button to a new level.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Where things go

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

Start in `public/automata.json`. Its `content` list gives each file an `id` (its name in the game), a `kind`
(what it holds) and a `path` (where to find it, starting inside `public/`). The game skips unlisted content.
Run `npm run check` to find a file listed in the wrong folder and see where it belongs.

- `public/config/` sets up the controls, the page around the game and the theme.
- `public/screens/` holds each screen, the flow between screens and the HUD (what shows over play).
- `public/content/` holds what the game is made of, such as levels. For each kind the game defines,
  put its shape in a folder called `kinds` in there and list it under `kinds` in `public/automata.json`.
- `messages/` holds the game's words, one file per language. Use the same word names in each file.
- `src/game.ts` draws the game and lists the rules in order. `src/things.ts` names the things and numbers
  the game keeps, and puts them where the scene file says. `src/rules.ts` says how they change.
  `src/main.ts` starts the game and rarely needs a change.

The tools make `plays/` for saved rounds, `shots/` for pictures and `dist/` for the built game.
Change the original files and build again to update what players see.

| I want to … | Change this file |
| --- | --- |
| Move the player's start or the places the coin goes | `public/content/yard.json` |
| Change the keys for walking | `public/config/controls.json` |
| Change the goal on the menu | `messages/en.json` |
| Show a count during play | `public/screens/hud.json` |
| Change how fast the player walks | `src/things.ts` |
| Change what happens after a win | `public/screens/flow.json` |
