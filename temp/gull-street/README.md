# Gull Street

A very small open street by the sea, made to test Automata Framework. It lives in `temp/` and is not meant to be merged.

Nettie wants her red coupe back. It is parked outside the Lido, and Brisk is watching it. Cut through the alley, take the car, shake Brisk off, then park in Nettie's garage. The five dots show how closely he is on you, and the four hearts show how much of the coupe is left. You lose if he catches you on foot, boxes you in, or the coupe is wrecked. A clean and quick run pays more.

|                   | Keys            | Touch            | Gamepad             |
| ----------------- | --------------- | ---------------- | ------------------- |
| Walk, steer       | WASD            | left stick       | left stick          |
| Look              | arrows or mouse | drag             | right stick         |
| Run, or drift     | Space or Shift  | hold Run / drift | bottom button or RT |
| Get in or out     | E or F          | Car              | top button          |
| Center the camera | C               |                  | right stick press   |

From the repository root, run `pnpm install && pnpm build`. Then in this folder:

- `npm run build` and `npx vite preview` play it. The first build sews the seven people and takes about two minutes.
- `npm test` plays whole runs without a browser, one that wins and one for each way to lose.
- `node art/cast.ts` writes the people's recipes again after a change, and `node art/manifest.ts` lists changed sounds, pictures and models.
