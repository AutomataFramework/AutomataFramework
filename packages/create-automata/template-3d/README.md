# __TITLE__

Walk to the gold cube three times to win. Use the left stick or WASD to move. Drag or use the arrow keys to turn.
Double-tap or press C to face forward. Tap Style or press L to switch between Vintage and Modern.

## Play and edit

1. Run `npm install`. It copies one base figure and builds the room.
2. Run `npm run dev`. Add `?look=vintage` or `?look=modern` to the local address to choose a starting style.
3. Edit `public/content/room.json` to change the walls and floor. Run `npm run prepare` to rebuild the room.
4. Run `npm run check` after each change. Use `npm run build` to make a playable copy in `dist/`.

Keep the room plan in version control. The generated files in `public/built/` and the copies made by
`figure.js` in `public/base-figures/` are rebuilt on install. The script copies the supplied bases named
by the listed appearances and the starter's runtime figure. Keep your own models and templates outside that folder.

## Where things are

- `src/main.ts` starts the shell with the game.
- `src/game.ts` opens the room in both styles, draws the figure and the cube, and lists the rules in order.
- `src/things.ts` names what goes in a save: the player, the coin (the gold cube) and how many coins were reached.
  Read the `sharedDeepMap` with `simulation.shared(yard).get()`. A system can move the player with
  `simulation.shared(yard).setKey('player.position3D', position3D)`.
- `src/rules.ts` moves the player, saves a checkpoint at each coin and checks for a win.
- `src/look.ts` switches the style when Style is pressed and shows its name on the HUD.
- `src/camera.ts` walks the figure and follows it with a shoulder camera. `src/room.ts` keeps the camera inside.
- `public/content/yard.json` is the scene: where the player starts and the three places the coin goes, in metres.
  Change a number while `npm run dev` runs, and the thing moves in the running game.
- `public/config/controls.json` lists the keys and buttons. The menus and HUD live in `public/screens/`.
- `messages/en.json` holds the game's words. To add a language, list it in `public/automata.json` and add a
  matching message file with the same keys.

## Export the game

Run `npm run export -- web` for a static site in `dist/web` or `npm run export -- itch` for `dist/itch/game.zip`.
Add `--check` to validate without bundling. Use `--out <empty-folder>` to keep an earlier build.
Both commands run your build steps and check the game first. They leave the source manifest alone.

To make a demo, run `npm run create -- export distribution --values '{"targets":{"itch":{"enabled":true,"tags":["demo"]}}}'`.
Set `overrides.demo` in `public/automata.json`. The itch.io build applies `web`, then `itch`, then `demo`.
The device still chooses whether to apply `touch`.

With `--publish`, web uses `automata link` and makes your project public on GitHub.
For itch.io, install and sign in to butler, then set `targets.itch.settings.destination` to
`owner/game:channel` in `public/config/export.json`. Keep credentials out of this file.

`AGENTS.md` is a guide for anyone helping you change the game. Edit it to explain your own rules.
Running `npm run link` makes the project public. Check what you are sharing first.
