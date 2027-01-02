# Hushyard

A small 3D stealth game in one courtyard, made to test Automata Framework. It lives in `temp/` and is not meant to be merged.

Gather five singing lights, then leave by the gate. The statues are blind and hunt what they hear. Running carries 8 metres, boards creak, and every light you hold makes you louder. The fountain hides half of any sound near it. A tossed pebble calls the statues to where it lands. The third light wakes a second statue, and the fifth opens the gate with a noise that both of them hear.

|        | Keys                    | Touch      | Gamepad           |
| ------ | ----------------------- | ---------- | ----------------- |
| Move   | WASD                    | left stick | left stick        |
| Look   | arrows or mouse         | drag       | right stick       |
| Hush   | hold Shift              | hold Hush  | left trigger      |
| Toss   | hold Space, aim, let go | hold Toss  | right trigger     |
| Center | C                       | double tap | right stick press |
| Style  | L                       | Style      | right bumper      |

Style switches between the Vintage and Modern looks during play.

From the repository root, run `pnpm install && pnpm build`. Then in this folder:

- `npm run bake` bakes the yard. It takes about 20 seconds and is needed once, and again after every change to `art/plan.ts` followed by `npm run plan`.
- `npm run dev` plays it. The development server is slow for this game, so judge speed with `npm run build` and `npx vite preview`.
- `npm test` plays whole runs without a browser, including one that wins.
