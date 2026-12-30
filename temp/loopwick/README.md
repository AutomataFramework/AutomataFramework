# Loopwick

A one-shot test game for the framework. You are an ember in a dark garden, trailing a burning thread. Close the thread
into a loop and it catches every shade inside. Keep the lantern's wick alight until dawn.

- Two in a loop score four times one, and three score nine times. Three or more also feed the wick.
- The wick's own flame burns any loop drawn round it.
- Touching a shade snaps the thread. A dash slips past.
- Red snippers cut the thread. Green fireflies feed the wick and make the thread longer.

| Steer | Dash |
| --- | --- |
| Touch: the stick, or drag anywhere | The button, or a double tap |
| Keyboard: arrows or WASD | Space |
| Gamepad: left stick or D-pad | The bottom button |
| Mouse or trackpad: move after a click, or two fingers | Click |

`pnpm dev` plays it. `pnpm check`, `pnpm typecheck` and `pnpm test` check it. `make-assets.ts` draws every picture and
writes every sound from code, so no picture or sound file is kept in the repository.

The rules are in `src/`, one file for each: `ember.ts` flies, `loops.ts` catches, `shades.ts` moves the shades and
`night.ts` sends the waves. `tests/play.ts` holds a player made of code, which shows that a night can be won.
