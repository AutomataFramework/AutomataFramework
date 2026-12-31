# Tumblekiln

A fast side-on platformer with a 3D hero on a 2D path, made to test Automata Framework. It lives in `temp/` and is not meant to be merged.

You are Saffi, a pangolin who runs embers for the potters of a hill town, and the great kiln at the far end is going cold. Curl up to roll down hills, carry the speed round the loops and off the ends of the ridge, and jump a second time in the air to dart at a lid, a crock or a bellows. Crocks walk the path. A hit scatters your beads, and a hit without beads, or a fall, costs one of three embers and goes back to the last lamp.

|                 | Keys               | Touch       | Gamepad    |
| --------------- | ------------------ | ----------- | ---------- |
| Run             | A and D, or arrows | left stick  | left stick |
| Jump, then dart | Space              | Jump button | A          |
| Roll            | Shift              | Roll button | X          |
| Pause           | Esc                | Pause       | Pause      |

Hold Roll while standing to wind up, and let go to shoot off.

The course is a chain of points in `src/course.ts`, each with a place, a direction and an up, so the loops and the ribbon over the ceiling are ordinary path. The rules in `src/rules` know only that line. `src/world` bends it in depth and builds the country round it. Every mesh, picture and sound is made in code.

From the repository root, run `pnpm install && pnpm build`. Then in this folder:

- `npm run dev` plays it. Judge its looks and speed with `npm run build` and `npx vite preview`.
- `npm test` plays the whole course without a browser, including runs that win and lose.
