# __TITLE__

Walk to the gold cube three times to win. Use the left stick or WASD to move. Drag or use the arrow keys to turn.
Double-tap or press C to face forward. Tap Style or press L to switch between Vintage and Modern.

## Play and edit

1. Run `npm install`. It copies one base figure and builds the room.
2. Run `npm run dev`. Add `?look=vintage` or `?look=modern` to the local address to choose a starting style.
3. Edit `public/content/room.json` to change the walls and floor. Run `npm run prepare` to rebuild the room.
4. Run `npm run check` after each change. Use `npm run build` to make a playable copy in `dist/`.

Keep the room plan in version control. The generated files in `public/built/` and the copies made by
`figure.js` are rebuilt on install. Make a separate copy before editing the base figure.

## Where things are

- `src/main.ts` opens the room in both styles and starts the shell.
- `src/game.ts` places the figure and cube and follows the figure with a shoulder camera.
- `src/rules.ts` moves the player, saves a checkpoint at each goal and checks for a win.
- `src/things.ts` names the player, the goal and what goes in a save.
- `public/content/level.json` lists the three goals on a flat floor plan. Each 24 pixels is one world unit.
- `public/config/controls.json` lists the keys and buttons. The menus and HUD live in `public/screens/`.
- `messages/en.json` holds the game's words. To add a language, list it in `public/automata.json` and add a
  matching message file with the same keys.

`AGENTS.md` is a guide for anyone helping you change the game. Edit it to explain your own rules.
Running `npm run link` makes the project public. Check what you are sharing first.
