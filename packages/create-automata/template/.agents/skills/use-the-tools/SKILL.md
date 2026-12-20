---
name: use-the-tools
description: Use when checking a change, trying inputs, saving a play, taking a picture or sharing the game.
---

# Use the tools

Run `npm install` once in the game folder. An agent with MCP can then start the tools using `.mcp.json`.
Each tool also works from the same folder as a command.

| Command | MCP tool | When to use it |
| --- | --- | --- |
| `npm run bake` | `bake_figures` | Make 3D splats. Use `npm run bake -- hero` for one figure. |
| `npm run check` | `check_game` | After each change, find mistakes and see how to fix them. |
| `npm run play` | `play_game` | Try inputs without a screen and see where the rules take the player. |
| `npm run record` | `record_play` | Before changing rules, give it inputs to save a play. |
| `npm run replay` | `replay_plays` | After a change, see which saved plays now end differently. |
| `npm run content` | `list_content` | Before writing a file, look up each file, its kind and its shape. |
| `npm run shot` | `take_screenshot` | After `npm run build`, save a picture of the game. |
| `npm run smooth` | `check_smoothness` | After `npm run build`, measure frames. “Not measured” is not a pass. |
| `npm run link` | `make_link` | Only on request. Sign in to GitHub first. Everything in the folder becomes public. |

Run `npm run check -- --fix` to restore the framework's missing or changed skills.

## Try a move

There are 60 ticks in a second. Each input gives a number of ticks and what the player does for that long.
For a game with a button called `right`, `[[30, { "down": ["right"] }], [10, {}]]` holds it for 30 ticks,
then lets go for 10. This starter uses a stick called `move`. Walk right to the first yellow square with
`npm run play -- --inputs '[[80,{"sticks":{"move":[1,0]}}]]'`.
Use the same flag with `npm run record`. For MCP, send the JSON as text in the `inputs` field.

## Make a change

Look up the content, record a play if the rules may change, then edit. Check the game, try the move and
replay saved rounds. Build it and take a picture to check what the player sees.
