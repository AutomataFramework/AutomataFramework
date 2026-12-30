# Slipfloe

The third test game for the framework, and the first that is played online. Two penguins share one melting ice floe. Slide
into the other one and knock them into the sea. Three rounds win the match, and the next match starts by itself.

- Hold Slide to wind up, then let go to shoot across the ice. A longer hold goes faster.
- The ice cracks from the outside in, so nobody can wait for ever.
- A fish makes you rounder. You are harder to shove, and slower.
- Alone, you play against a penguin that plays itself.
- If a player loses the line, the floe waits for them and counts down again.

|                   | Waddle             | Slide             |
| ----------------- | ------------------ | ----------------- |
| Touch             | The stick          | Slide             |
| Keyboard          | Arrows             | Space             |
| Gamepad           | Left stick or D-pad | The bottom button |
| Mouse or trackpad | Scroll             | Left click        |

## Play it with two players

1. Build the packages once with `pnpm build` at the root, then run `pnpm install` again so that the game finds the tools.
2. In `temp/slipfloe`, run `pnpm server` in one terminal and `pnpm dev` in another.
3. Open the page in two windows. In one, choose Multiplayer and Make a room. In the other, choose Join a room and type the code.
4. Press Ready in both.

The room server listens on this computer only. The preview of the pull request has no server. There, two tabs of the same
browser share a room, and the first tab hosts it, so keep that one open.

## Check it

`pnpm check`, `pnpm typecheck` and `pnpm test` check the rules, and two players on a late line with no browser.

`pnpm build && pnpm playtest` starts a room server and two real browsers. They meet in the lobby, play, and compare the
hash of every 30th tick. Give it two browsers, such as `pnpm playtest chromium webkit`, and a part:

- `--part=match` plays a round by hand and then a long wild match. Node then plays the recording to the same end.
- `--part=line` cuts one player's connection and brings it back.
- `--part=reload` reloads one player's tab.
- `--part=knock` changes one player's state on purpose, so that the framework has a difference to find.

## Where things are

- `src/match.ts` holds the rounds, `src/penguins.ts` the sliding and shoving, `src/ice.ts` the floe, `src/bot.ts` the
  penguin that plays itself. `src/draw.ts` only draws.
- `public/config/online.json` names the room server. `src/demo.ts` starts the version for the preview.
- `make-assets.ts` writes the picture and the sounds, so neither is kept in the repository.
