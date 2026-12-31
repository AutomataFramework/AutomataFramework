# Rillwing

A small 3D flying game in one canyon, made to test Automata Framework. It lives in `temp/` and is not meant to be merged.

You are a lilac-breasted roller on the way home. Gather at least 30 of the 52 pieces of thistledown that hang along the river, and reach the nest at the far end with a feather left. Diving gains speed and climbing spends it. Flying close to rock or water stores wind, and a roll spends half of it on a burst that also draws in down and shrugs off knocks. Let go of the stick and the bird follows the river, though not always round the stones in it.

|       | Keys           | Touch       | Gamepad    |
| ----- | -------------- | ----------- | ---------- |
| Fly   | WASD           | left stick  | left stick |
| Roll  | Space or click | Roll button | A          |
| Pause | Esc            | Pause       | Pause      |

The canyon is arithmetic in `src/canyon.ts`. The rules fly through it and `src/world` draws it, so what you see is what you hit. Every rock, plant and sky picture is painted when the game opens, and nothing is baked.

From the repository root, run `pnpm install && pnpm build`. Then in this folder:

- `npm run dev` plays it. Judge its looks and speed with `npm run build` and `npx vite preview`.
- `npm test` flies the whole canyon without a browser, including flights that win and lose.
