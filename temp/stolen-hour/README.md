# The Stolen Hour

The third one-shot test game for the framework, and the first one made of words. It is a small detective story in a town
with two areas. Somebody has taken the chime out of the town clock, and the last ferry leaves at midnight.

- Talk to six townsfolk and look at six things. What they say depends on what you know and what you hold.
- Trade at Pell's cart for a lens and a lantern. Neither shows you anything until it is in your hand.
- Three people follow their own routine. Marla lights seven lamps, and the town changes with each one.
- Name the thief to the mayor. The wrong name ends the case, and so does midnight.

|                   | Walk                    | Talk or look      | Next thing     | Quick items              | Casebook             |
| ----------------- | ----------------------- | ----------------- | -------------- | ------------------------ | -------------------- |
| Touch             | The stick               | The words shown   |                | The round button         | The four squares     |
| Keyboard          | Arrows or WASD          | E, Space or Enter | F              | Hold Q                   | I                    |
| Gamepad           | Left stick or D-pad     | The bottom button | The top button | Hold the left bumper     | The select button    |
| Mouse or trackpad | Scroll                  | Left click        |                |                          | The four squares     |

`pnpm dev` plays it. `pnpm check`, `pnpm typecheck` and `pnpm test` check it.

## What it uses

It is built on `core`, `2d`, `2d/light`, `shell` and eleven of the extensions: `talk`, `journal`, `goals`, `items`,
`trade`, `maps`, `sequences`, `brains`, `paths`, `levels` and `life`. The panels are the ones that come with them.
Every word is in `messages/`, in English and in Spanish.

## Where things are

- `public/content/` holds the story: the talks, the two cutscenes, the goals, the clues, the cart and three routines.
- `src/town.ts` is the plan of the town. `pnpm map` turns it into the streets that people walk.
- `src/desk.ts` joins the extensions together, once for each running game.
- `src/` has one file for each rule: `people.ts`, `detective.ts` and `evening.ts`. `src/draw/` only draws.
- `art/` draws every picture and writes every sound from code. `make-assets.ts` runs it, so neither is kept in the repository.
- `tests/play.ts` is a detective made of code, who solves the case with no browser.
