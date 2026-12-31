# Noonhouse

A small first-person puzzle game, and a test of how far Automata Framework carries one. It is not meant to be merged.

An old sun observatory has been shut for years. One ray of light still gets in through a brass eye in the wall. Carry
mirrors, bend the ray through three rooms and bring noon back to the dome.

## Play

| | Keyboard and mouse | Touch | Gamepad |
| --- | --- | --- | --- |
| Walk | W A S D | Left thumb | Left stick |
| Look | Mouse or arrows | Drag on the right | Right stick |
| Lift or put down | E, Space or left click | Double tap, or the Use button | A |
| Turn a mirror | R or right click | The Turn button | X |

- Light on a door wakes it, and it stays open.
- A plate holds its gate open only while something heavy rests on it.
- Walk into the cart to push it along its rail.
- Nothing can be lost or stuck. Restart from the pause screen at any time.

## Run it

```sh
pnpm install
cd temp/noonhouse
pnpm run bake
pnpm run dev
```

The sound files and the baked light are made on your machine and are not in the repository. `pnpm run build` makes the
version to judge, since the development server is much slower.
